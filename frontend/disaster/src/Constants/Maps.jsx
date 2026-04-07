import React, { useEffect, useState } from "react";
import { GoogleMap, Marker, useLoadScript } from "@react-google-maps/api";

const mapContainerStyle = {
  width: "100%",
  height: "100vh",
};

const LocationScreen = ({ setLocation, showDangerLocation, dangerLocation }) => {
  const [userLocation, setUserLocation] = useState(null);
  const [markerLocation, setMarkerLocation] = useState(null);
  const [clickState, setClickState] = useState(0); // 0 = First click, 1 = Second click

  const googleMapsApiKey = process.env.REACT_APP_GOOGLE_MAPS_API_KEY || "YOUR_GOOGLE_MAPS_API_KEY";

  const { isLoaded, loadError } = useLoadScript({
    googleMapsApiKey: googleMapsApiKey,
    libraries: ["places"],
  });

  useEffect(() => {
    getCurrentLocation();
  }, []);

  const getCurrentLocation = () => {
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          const newLocation = {
            lat: position.coords.latitude,
            lng: position.coords.longitude,
          };
          setUserLocation(newLocation);
          if (!showDangerLocation) {
            setMarkerLocation(newLocation);
            setLocation(newLocation);
          }
        },
        (error) => {
          console.error("Error fetching location:", error.message);
          alert("Unable to fetch location. Please enable location services.");
        }
      );
    } else {
      alert("Geolocation is not supported by your browser.");
    }
  };

  const handleMapClick = (event) => {
    if (showDangerLocation) return;

    const clickedLat = event.latLng.lat();
    const clickedLng = event.latLng.lng();
    const newMarkerLocation = { lat: clickedLat, lng: clickedLng };
  
    // Move the marker on every click
    setMarkerLocation(newMarkerLocation);
    setLocation(newMarkerLocation);
  
    if (clickState === 1) {
      // even if prediction is not passed, allow map route by click state logic
      if (userLocation) {
        const mapsUrl = `https://www.gomaps.pro/maps/dir/?api=1&origin=${userLocation.lat},${userLocation.lng}&destination=${clickedLat},${clickedLng}&travelmode=driving`;
        window.open(mapsUrl, "_blank");
        setClickState(0);
      }
    } else {
      setClickState(1);
    }
  };
  
  

  if (!isLoaded) return <div>Loading Maps...</div>;

  if (loadError) {
    return (
      <div style={{ padding: "20px", color: "red", fontSize: "16px" }}>
        <h3>❌ Error Loading Google Maps</h3>
        <p>Add your Google Maps API key to the .env file:</p>
        <code>REACT_APP_GOOGLE_MAPS_API_KEY=YOUR_KEY_HERE</code>
        <p>Console error: {loadError.message}</p>
      </div>
    );
  }

  return (
    <div style={mapContainerStyle}>
      <GoogleMap mapContainerStyle={mapContainerStyle} zoom={10} center={userLocation || dangerLocation} onClick={handleMapClick}>
        {userLocation && <Marker position={userLocation} label="You" />}
        {markerLocation && !showDangerLocation && (
          <Marker
            position={markerLocation}
            icon={{
              url: "https://maps.google.com/mapfiles/kml/paddle/grn-blank.png",
              scaledSize: new window.google.maps.Size(30, 30),
            }}
          />
        )}
        {showDangerLocation && dangerLocation && (
          <Marker
            position={dangerLocation}
            label="Danger Zone"
            icon={{
              url: "https://maps.google.com/mapfiles/kml/paddle/red-circle.png",
              scaledSize: new window.google.maps.Size(35, 35),
            }}
          />
        )}
      </GoogleMap>
    </div>
  );
};

export default LocationScreen;
