import * as Location from "expo-location";

import { ActivityIndicator, Image, StyleSheet, Text, View } from "react-native";
import MapView, { Marker, Region } from "react-native-maps";
import React, { useCallback, useEffect, useRef, useState } from "react";

import radarIcon from "../../assets/icons/radar.png";

interface LocationCoords {
  latitude: number;
  longitude: number;
}

interface Radar {
  "Numero de radar": string;
  "Type de radar": string;
  "Date de mise-en-service": string;
  Latitude: string;
  Longitude: string;
  VMA: string;
}

export default function HomeScreen() {
  const [location, setLocation] = useState<LocationCoords | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [radars, setRadars] = useState<Radar[]>([]);
  const [visibleRadars, setVisibleRadars] = useState<Radar[]>([]);
  const [region, setRegion] = useState<Region | null>(null);

  const lastRegionRef = useRef<Region | null>(null);

  useEffect(() => {
    (async () => {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== "granted") {
        setErrorMsg("Permission refusée pour accéder à la localisation");
        return;
      }

      const loc = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.High,
      });

      const userLocation = {
        latitude: loc.coords.latitude,
        longitude: loc.coords.longitude,
      };

      setLocation(userLocation);
      setRegion({
        ...userLocation,
        latitudeDelta: 1,
        longitudeDelta: 1,
      });

      try {
        const response = await fetch("https://5275749c6697.ngrok-free.app/api/radars");
        const data = await response.json();
        setRadars(data);
      } catch (err) {
        console.error("Erreur API radars :", err);
      }
    })();
  }, []);

  const handleRegionChangeComplete = useCallback(
    (newRegion: Region) => {
      // éviter les recalculs inutiles
      const last = lastRegionRef.current;
      if (last) {
        const movedEnough =
          Math.abs(newRegion.latitude - last.latitude) > 0.001 ||
          Math.abs(newRegion.longitude - last.longitude) > 0.001 ||
          Math.abs(newRegion.latitudeDelta - last.latitudeDelta) > 0.001;
        if (!movedEnough) return;
      }

      lastRegionRef.current = newRegion;
      setRegion(newRegion);

      // Seuil de zoom : on affiche les radars seulement si assez zoomé
      const zoomThreshold = 0.7;
      if (newRegion.latitudeDelta > zoomThreshold) {
        setVisibleRadars([]);
        return;
      }

      // Calcul de la zone visible (bounding box)
      const latMin = newRegion.latitude - newRegion.latitudeDelta / 2;
      const latMax = newRegion.latitude + newRegion.latitudeDelta / 2;
      const lonMin = newRegion.longitude - newRegion.longitudeDelta / 2;
      const lonMax = newRegion.longitude + newRegion.longitudeDelta / 2;

      // Filtrage des radars visibles
      const filtered = radars.filter((radar) => {
        const lat = parseFloat(radar.Latitude);
        const lon = parseFloat(radar.Longitude);
        return lat >= latMin && lat <= latMax && lon >= lonMin && lon <= lonMax;
      });

      setVisibleRadars(filtered);
    },
    [radars]
  );

  if (errorMsg) {
    return (
      <View style={styles.center}>
        <Text>{errorMsg}</Text>
      </View>
    );
  }

  if (!location || !region) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" />
        <Text>Chargement de la position...</Text>
      </View>
    );
  }

  return (
    <MapView
      style={styles.map}
      initialRegion={region}
      showsUserLocation
      // followsUserLocation // 👈 tu peux le réactiver si tu veux que la carte suive ton GPS
      onRegionChangeComplete={handleRegionChangeComplete}
    >
      {/* Marqueurs des radars visibles */}
      {visibleRadars.map((radar) => (
        <Marker
          key={radar["Numero de radar"]}
          coordinate={{
            latitude: parseFloat(radar.Latitude),
            longitude: parseFloat(radar.Longitude),
          }}
          title={`Radar ${radar["Numero de radar"]}`}
          description={`Type : ${radar["Type de radar"]} | VMA : ${radar.VMA}`}
        >
          {/* Icône personnalisée du radar */}
          <View style={styles.iconWrapper}>
            <Image source={radarIcon} style={styles.radarIcon} />
          </View>
        </Marker>
      ))}
    </MapView>
  );
}

const styles = StyleSheet.create({
  map: {
    flex: 1,
  },
  center: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  iconWrapper: {
    alignItems: "center",
    justifyContent: "center",
    padding: 4,
    borderRadius: 20,
  },
  radarIcon: {
    width: 40, // taille personnalisée de l’icône
    height: 40,
    resizeMode: "contain",
  },
});
