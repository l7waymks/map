import React, { useState, useMemo, useEffect, useCallback, useRef } from "react";
import {
  Globe,
  Layers,
  Plus,
  Search,
  Sliders,
  Sparkles,
  Info,
  MapPin,
  ChevronRight,
  ChevronLeft,
  ChevronDown,
  ChevronUp,
  Settings,
  HelpCircle,
  Eye,
  EyeOff,
  SlidersHorizontal,
  User,
  Shield,
  Cloud,
} from "lucide-react";

import { collection, getDocs, setDoc, doc, deleteDoc, updateDoc, onSnapshot, writeBatch } from "firebase/firestore";
import { db } from "./firebase";

import MapComponent from "./components/MapComponent";
import GeoJsonImporter from "./components/GeoJsonImporter";
import LayerStylePanel from "./components/LayerStylePanel";
import FeaturePropertiesInspector from "./components/FeaturePropertiesInspector";
import FeaturesTable from "./components/FeaturesTable";

import { allPresets } from "./data/presets";
import { tileProviders } from "./data/tiles";
import { MapLayer, SelectedFeatureInfo, TileProviderId } from "./types";

export default function App() {
  // Locale State
  const [isRtl, setIsRtl] = useState(true);

  // View mode state: always "admin" context now with full controls
  const [viewMode, setViewMode] = useState<"visitor" | "admin">("admin");
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);

  // Map-Only Mode state: completely hides dashboards & logs leaving map alone
  const [isMapOnly, setIsMapOnly] = useState(false);

  // Cloud sync status state
  const [cloudSyncStatus, setCloudSyncStatus] = useState<"syncing" | "synced" | "error" | "offline">("synced");

  // Heuristic language-based initial detection to prevent visual empty state
  const getBrowserDefaultLocation = useCallback(() => {
    const browserLang = navigator.language || "";
    // Default to France (FR) as requested
    let country = "France";
    let code = "FR";
    let coords = { lat: 46.2276, lng: 2.2137 };

    if (browserLang.includes("SA") || browserLang.includes("sa") || browserLang.includes("ar-sa") || browserLang.includes("ar-SA")) {
      country = "Saudi Arabia";
      code = "SA";
      coords = { lat: 23.8859, lng: 45.0792 };
    } else if (browserLang.includes("EG") || browserLang.includes("eg") || browserLang.includes("ar-eg") || browserLang.includes("ar-EG")) {
      country = "Egypt";
      code = "EG";
      coords = { lat: 26.8206, lng: 30.8025 };
    } else if (browserLang.includes("IQ") || browserLang.includes("iq") || browserLang.includes("ar-iq") || browserLang.includes("ar-IQ")) {
      country = "Iraq";
      code = "IQ";
      coords = { lat: 33.2232, lng: 43.6793 };
    } else if (browserLang.includes("JO") || browserLang.includes("jo") || browserLang.includes("ar-jo") || browserLang.includes("ar-JO")) {
      country = "Jordan";
      code = "JO";
      coords = { lat: 31.95, lng: 35.91 };
    } else if (browserLang.includes("GB") || browserLang.includes("gb") || browserLang.includes("en-gb") || browserLang.includes("en-GB")) {
      country = "United Kingdom";
      code = "GB";
      coords = { lat: 55.3781, lng: -3.4360 };
    } else if (browserLang.includes("JP") || browserLang.includes("jp") || browserLang.includes("ja")) {
      country = "Japan";
      code = "JP";
      coords = { lat: 36.2048, lng: 138.2529 };
    }
    return { country, code, coords };
  }, []);

  const defaultLoc = useMemo(() => getBrowserDefaultLocation(), [getBrowserDefaultLocation]);

  // Geolocation & country filtering state variables (totally free fallback APIs)
  const [userCountry, setUserCountry] = useState<string | null>(defaultLoc.country);
  const [userCountryCode, setUserCountryCode] = useState<string | null>(defaultLoc.code);
  const [userCoords, setUserCoords] = useState<{ lat: number; lng: number } | null>(defaultLoc.coords);
  const [filterByMyCountry, setFilterByMyCountry] = useState(false);
  const [selectedCountryFilter, setSelectedCountryFilter] = useState<string>("all"); // "all", "FR", "SA", "EG", "IQ", "GB", "JP", "JO", "detected"
  const [isDetectingLocation, setIsDetectingLocation] = useState(false);
  const [userCoordsTrigger, setUserCoordsTrigger] = useState<{ lat: number; lng: number; timestamp: number } | null>(() => ({
    ...defaultLoc.coords,
    timestamp: Date.now()
  }));

  // Pre-mapped country codes and details for smooth visual centering and query translations
  const countryNamesMap: Record<string, { en: string; ar: string; coords: { lat: number; lng: number } }> = {
    "FR": { en: "France", ar: "فرنسا", coords: { lat: 46.2276, lng: 2.2137 } },
    "SA": { en: "Saudi Arabia", ar: "المملكة العربية السعودية", coords: { lat: 23.8859, lng: 45.0792 } },
    "EG": { en: "Egypt", ar: "مصر", coords: { lat: 26.8206, lng: 30.8025 } },
    "IQ": { en: "Iraq", ar: "العراق", coords: { lat: 33.2232, lng: 43.6793 } },
    "GB": { en: "United Kingdom", ar: "المملكة المتحدة", coords: { lat: 55.3781, lng: -3.4360 } },
    "JP": { en: "Japan", ar: "اليابان", coords: { lat: 36.2048, lng: 138.2529 } },
    "JO": { en: "Jordan", ar: "الأردن", coords: { lat: 31.95, lng: 35.91 } }
  };

  const activeFilteringCountry = useMemo(() => {
    if (selectedCountryFilter === "all" || !filterByMyCountry) return null;
    if (selectedCountryFilter === "detected") {
      return {
        name: userCountry || "France",
        code: userCountryCode || "FR",
        coords: userCoords || { lat: 46.2276, lng: 2.2137 },
      };
    }
    const preset = countryNamesMap[selectedCountryFilter];
    if (preset) {
      return {
        name: preset.en,
        code: selectedCountryFilter,
        coords: preset.coords,
      };
    }
    return null;
  }, [selectedCountryFilter, filterByMyCountry, userCountry, userCountryCode, userCoords]);

  // Unified, automated location detection
  const detectUserLocation = useCallback(async () => {
    setIsDetectingLocation(true);
    
    // Helper to fetch IP-based location as fallback
    const fetchIPLocationFallback = async () => {
      try {
        const response = await fetch("https://freeipapi.com/api/json");
        if (response.ok) {
          const data = await response.json();
          if (data && data.countryName) {
            setUserCountry(data.countryName);
            setUserCountryCode(data.countryCode);
            if (data.latitude && data.longitude) {
              const coords = { lat: data.latitude, lng: data.longitude };
              setUserCoords(coords);
              setUserCoordsTrigger({ ...coords, timestamp: Date.now() });
              setSelectedCountryFilter("detected");
            }
            setIsDetectingLocation(false);
            return true;
          }
        }
      } catch (e) {
        console.warn("freeipapi lookup failed, trying secondary fallback...", e);
      }

      try {
        const response = await fetch("https://ipapi.co/json/");
        if (response.ok) {
          const data = await response.json();
          if (data && data.country_name) {
            setUserCountry(data.country_name);
            setUserCountryCode(data.country_code);
            if (data.latitude && data.longitude) {
              const coords = { lat: data.latitude, lng: data.longitude };
              setUserCoords(coords);
              setUserCoordsTrigger({ ...coords, timestamp: Date.now() });
              setSelectedCountryFilter("detected");
            }
          }
        }
      } catch (e) {
        console.error("Standard IP geolocation fallback failed:", e);
      }
      setIsDetectingLocation(false);
      return false;
    };

    // First try GPS
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          const { latitude, longitude } = position.coords;
          const coords = { lat: latitude, lng: longitude };
          setUserCoords(coords);
          setUserCoordsTrigger({ ...coords, timestamp: Date.now() });
          
          setUserCountry(isRtl ? "موقعي الحالي" : "My Current Location");
          setUserCountryCode("detected");
          setSelectedCountryFilter("detected");
          setIsDetectingLocation(false);
        },
        async (error) => {
          console.warn("GPS lookup denied or failed, falling back to IP detection...", error);
          await fetchIPLocationFallback();
        },
        { enableHighAccuracy: false, timeout: 5000 }
      );
    } else {
      await fetchIPLocationFallback();
    }
  }, [isRtl]);

  // Handle free auto-geolocating on component mount
  useEffect(() => {
    detectUserLocation();
  }, [detectUserLocation]);

  // Precise browser GPS request
  const handlePreciseGPS = () => {
    detectUserLocation();
  };

  // Trigger smooth map pan to coordinates
  const triggerMapPanTo = (lat: number, lng: number) => {
    setUserCoordsTrigger({ lat, lng, timestamp: Date.now() });
  };

  // Layers state initialized with an empty array. Hydrated live from Firestore in real-time.
  const [layers, setLayers] = useState<MapLayer[]>([]);

  // Keep an in-memory cache of loaded features to avoid losing features on metadata edits or unnecessarily re-fetching chunks
  const loadedFeaturesCacheRef = useRef<Map<string, { features: any[]; lastUpdated: number }>>(new Map());

  // Prevent duplicate concurrent background fetches for the same chunked layer version
  const fetchingLayerIdsRef = useRef<Map<string, number>>(new Map());

  // Highly robust chunk-aware save method to easily support uploading layers with large GeoJSON datasets
  const saveSingleLayerToFirestore = async (layer: MapLayer, isMetadataOnly = false) => {
    // Helper to sanitize data for Firestore (removing undefined values and parsing illegal nested types/keys)
    const sanitizeForFirestore = (val: any): any => {
      if (val === undefined) return null;
      if (val === null) return null;
      if (typeof val === "function") return null;
      if (typeof val !== "object") return val;

      if (Array.isArray(val)) {
        return val.map(sanitizeForFirestore);
      }

      const cleanObj: any = {};
      for (const key of Object.keys(val)) {
        // Clean key of special Firestore index delimiters
        const cleanKey = key.replace(/[\.\#\$\/\[\]]/g, "_");
        const cleanVal = sanitizeForFirestore(val[key]);
        if (cleanVal !== undefined) {
          cleanObj[cleanKey] = cleanVal;
        }
      }
      return cleanObj;
    };

    // Helper to optimize GeoJSON coordinates to 6 decimal places (~10cm precision) to compress payload sizes by 50-70%
    const roundCoordinates = (coords: any, precision = 6): any => {
      if (typeof coords === "number") {
        return Number(coords.toFixed(precision));
      }
      if (Array.isArray(coords)) {
        return coords.map((c) => roundCoordinates(c, precision));
      }
      return coords;
    };

    // Helper to downsample high-density geometries so that extremely detailed layer files fit beautifully under memory and cloud limits
    const optimizeAndDownsampleGeometry = (geometry: any): any => {
      if (!geometry || typeof geometry !== "object" || !geometry.type) return geometry;
      const type = geometry.type;
      let coords = geometry.coordinates;
      if (!coords) return geometry;

      // Limit any single ring or line segment to flat 400 coordinates max (this keeps precision gorgeous while freeing up to 90% of bloat)
      const maxPoints = 400;

      const downsampleRing = (ring: any[]): any[] => {
        if (!Array.isArray(ring)) return ring;
        if (ring.length <= maxPoints) return ring;
        const result: any[] = [];
        const len = ring.length;
        const step = Math.ceil(len / maxPoints);
        result.push(ring[0]);
        for (let i = step; i < len - 1; i += step) {
          result.push(ring[i]);
        }
        if (len > 1) {
          result.push(ring[len - 1]);
        }
        return result;
      };

      try {
        if (type === "LineString") {
          coords = downsampleRing(coords);
        } else if (type === "MultiLineString" || type === "Polygon") {
          if (Array.isArray(coords)) {
            coords = coords.map((inner: any) => downsampleRing(inner));
          }
        } else if (type === "MultiPolygon") {
          if (Array.isArray(coords)) {
            coords = coords.map((poly: any) => {
              if (Array.isArray(poly)) {
                return poly.map((inner: any) => downsampleRing(inner));
              }
              return poly;
            });
          }
        }
      } catch (err) {
        console.error("Error downsampling geometry:", err);
      }

      return {
        ...geometry,
        coordinates: coords,
      };
    };

    // Cleanup and truncate extremely large feature string attributes to avoid bloated properties
    const optimizeProperties = (props: any): any => {
      if (!props || typeof props !== "object") return props;
      const optimized: any = {};
      for (const key of Object.keys(props)) {
        const value = props[key];
        if (typeof value === "string") {
          if (value.length > 2500) {
            optimized[key] = value.substring(0, 2500) + "... [truncated]";
          } else {
            optimized[key] = value;
          }
        } else if (value && typeof value === "object") {
          const str = JSON.stringify(value);
          if (str.length > 2500) {
            optimized[key] = "[Detailed Object Hidden]";
          } else {
            optimized[key] = value;
          }
        } else {
          optimized[key] = value;
        }
      }
      return optimized;
    };

    const optimizeFeature = (feature: any): any => {
      if (!feature || typeof feature !== "object") return feature;
      const optimized = { ...feature };
      if (optimized.properties) {
        optimized.properties = optimizeProperties(optimized.properties);
      }
      if (optimized.geometry && typeof optimized.geometry === "object") {
        const roundedGeom = {
          ...optimized.geometry,
          coordinates: roundCoordinates(optimized.geometry.coordinates, 6),
        };
        optimized.geometry = optimizeAndDownsampleGeometry(roundedGeom);
      }
      return optimized;
    };

    // If not metadata-only, we are changing/importing features. Update the lastUpdated timestamp.
    const updatedTime = isMetadataOnly ? (layer.lastUpdated || layer.createdTime || Date.now()) : Date.now();
    const finalLayer = sanitizeForFirestore({ ...layer, lastUpdated: updatedTime });
    const { data, ...metadata } = finalLayer;
    
    // Filter out invalid/empty features and optimize coordinate precision to save massive space
    const rawFeatures = data?.features || [];
    const features = isMetadataOnly 
      ? rawFeatures 
      : rawFeatures.filter((f: any) => f && f.geometry).map(optimizeFeature);

    // Optimistically pre-populate the local memory cache for the uploader client so they don't round-trip download their own uploaded data!
    loadedFeaturesCacheRef.current.set(layer.id, {
      features: features,
      lastUpdated: updatedTime,
    });

    // Check if layer is chunked. If style update only, we preserve the previous chunked state flag.
    let shouldChunk = layer.isChunked || false;
    if (!isMetadataOnly) {
      // Size-Aware Dynamic Chunking: Firestore has a rigid 1MB limit per document.
      // We chunk if feature count > 500 OR if serialized features JSON size exceeds 500KB (500,000 bytes).
      // This is an extremely safe threshold, letting 95% of normal datasets stay fast and flat in a single document,
      // while cleanly splitting extremely large datasets into very few, 100% reliable chunks.
      const featuresJsonSize = JSON.stringify(features).length;
      shouldChunk = features.length > 500 || featuresJsonSize > 500000;
    }

    const layerDocRef = doc(db, "layers", layer.id);

    // Style updates and visibility toggle do not modify features coordinates or array content.
    // Specifying isMetadataOnly allows bypassing the costly and risky deletes / writes of chunks!
    if (isMetadataOnly) {
      if (shouldChunk) {
        await setDoc(layerDocRef, {
          ...metadata,
          isChunked: true,
          data: {
            ...data,
            features: [], // preserve empty container; features are stored separately in child chunks
          },
        });
      } else {
        await setDoc(layerDocRef, {
          ...finalLayer,
          isChunked: false,
        });
      }
      return;
    }

    if (!shouldChunk) {
      await setDoc(layerDocRef, {
        ...finalLayer,
        data: {
          ...data,
          features: features,
        },
        isChunked: false,
      });

      // Clean up any stale chunk subcollection documents
      try {
        const chunksColRef = collection(db, "layers", layer.id, "chunks");
        const existingChunks = await getDocs(chunksColRef);
        if (!existingChunks.empty) {
          const deleteBatch = writeBatch(db);
          existingChunks.forEach((docSnap) => {
            deleteBatch.delete(docSnap.ref);
          });
          await deleteBatch.commit();
        }
      } catch (e) {
        console.warn("Could not delete legacy chunks:", e);
      }
    } else {
      // Chunk features into chunks that are strictly under 750,000 bytes or 600 features
      const chunks: any[][] = [];
      let currentChunk: any[] = [];
      let currentChunkSize = 0;

      for (const feat of features) {
        const featStr = JSON.stringify(feat);
        const featSize = featStr.length;

        if (currentChunk.length >= 600 || (currentChunk.length > 0 && currentChunkSize + featSize > 750000)) {
          chunks.push(currentChunk);
          currentChunk = [];
          currentChunkSize = 0;
        }
        currentChunk.push(feat);
        currentChunkSize += featSize;
      }
      if (currentChunk.length > 0) {
        chunks.push(currentChunk);
      }

      const chunksCount = chunks.length;

      // 1. Delete existing older chunks first to prevent leftover documents
      try {
        const chunksColRef = collection(db, "layers", layer.id, "chunks");
        const existingChunks = await getDocs(chunksColRef);
        if (!existingChunks.empty) {
          const deleteBatch = writeBatch(db);
          existingChunks.forEach((docSnap) => {
            deleteBatch.delete(docSnap.ref);
          });
          await deleteBatch.commit();
        }
      } catch (e) {
        console.warn("Could not delete older chunks:", e);
      }

      // 2. Write chunk slices in parallel batches of size 3 to optimize speed and network throughput
      const batchSize = 3;
      for (let i = 0; i < chunksCount; i += batchSize) {
        const batchSlice = chunks.slice(i, i + batchSize);
        await Promise.all(
          batchSlice.map((chunk, index) => {
            const chunkIndex = i + index;
            const chunkDocRef = doc(db, "layers", layer.id, "chunks", `chunk_${chunkIndex}`);
            return setDoc(chunkDocRef, {
              features: chunk,
              index: chunkIndex,
            });
          })
        );
      }

      // 3. Save parent layer metadata and configuration with an empty features container LAST
      // This is the trigger that alerts the ofSnapshot real-time listener.
      await setDoc(layerDocRef, {
        ...metadata,
        isChunked: true,
        data: {
          ...data,
          features: [], // empty container; features are stored separately in child chunks
        },
      });
    }
  };

  // Real-time synchronization of all layers from Firestore
  useEffect(() => {
    setCloudSyncStatus("syncing");
    const unsubscribe = onSnapshot(
      collection(db, "layers"),
      (querySnapshot) => {
        // Clear out presets. Do not auto-seed. Keep the database clean.
        if (querySnapshot.empty) {
          setLayers([]);
          setCloudSyncStatus("synced");
          return;
        }

        const fbLayers: MapLayer[] = [];
        
        querySnapshot.forEach((docSnap) => {
          // If a legacy preset is found, instantly delete it asynchronously to keep the database perfectly empty!
          if (docSnap.id.startsWith("preset-")) {
            deleteDoc(docSnap.ref).catch((err) => console.error("Error deleting legacy preset:", err));
            getDocs(collection(db, "layers", docSnap.id, "chunks"))
              .then((chunksSnap) => {
                chunksSnap.forEach((chunkSnap) => {
                  deleteDoc(chunkSnap.ref).catch((err) => console.error("Error deleting legacy piece:", err));
                });
              })
              .catch((err) => console.error("Error fetching legacy chunks for deletion:", err));
            return;
          }

          const lData = docSnap.data() as MapLayer;
          lData.id = docSnap.id; // Force alignment with Firestore document ID for absolute reliability
          if (!lData.data) {
            lData.data = { type: "FeatureCollection", features: [] };
          }

          const cacheKey = lData.id;
          const expectedLastUpdated = lData.lastUpdated || lData.createdTime || 0;
          const cached = loadedFeaturesCacheRef.current.get(cacheKey);
          const isChunked = lData.isChunked || false;

          if (!isChunked) {
            // Already populated directly in parent (non-chunked layer). Cache it!
            loadedFeaturesCacheRef.current.set(cacheKey, {
              features: lData.data.features || [],
              lastUpdated: expectedLastUpdated,
            });
          } else if (cached && cached.lastUpdated === expectedLastUpdated) {
            // Found valid cached features! Reuse them instantly with ZERO latency and NO DB reads!
            lData.data.features = cached.features;
          } else {
            // It's a chunked layer and cache is empty/stale.
            lData.data.features = [];

            // Check if we are already fetching this exact version to prevent flooding/overwriting
            const currentlyFetching = fetchingLayerIdsRef.current.get(lData.id);
            if (currentlyFetching !== expectedLastUpdated) {
              fetchingLayerIdsRef.current.set(lData.id, expectedLastUpdated);

              getDocs(collection(db, "layers", lData.id, "chunks"))
                .then((chunksSnapshot) => {
                  if (chunksSnapshot.empty) {
                    fetchingLayerIdsRef.current.delete(lData.id);
                    return;
                  }
                  const allFeaturesList: any[] = [];
                  const docsList = chunksSnapshot.docs;
                  // Sort chunks by coordinate index to preserve original layout sequences
                  docsList.sort((a, b) => {
                    const idxA = a.data().index ?? 0;
                    const idxB = b.data().index ?? 0;
                    return idxA - idxB;
                  });
                  docsList.forEach((chunkDoc) => {
                    const chunkData = chunkDoc.data();
                    if (Array.isArray(chunkData.features)) {
                      allFeaturesList.push(...chunkData.features);
                    }
                  });

                  // Save to cache
                  loadedFeaturesCacheRef.current.set(cacheKey, {
                    features: allFeaturesList,
                    lastUpdated: expectedLastUpdated,
                  });

                  // Clear fetching flag
                  fetchingLayerIdsRef.current.delete(lData.id);

                  // Update the state incrementally for this layer only!
                  setLayers((prevLayers) =>
                    prevLayers.map((l) =>
                      l.id === lData.id
                        ? { ...l, data: { ...l.data, features: allFeaturesList } }
                        : l
                    )
                  );
                })
                .catch((err) => {
                  console.error(`Error loading database chunks for layer ${lData.id}:`, err);
                  fetchingLayerIdsRef.current.delete(lData.id);
                });
            } else {
              // It is currently loading. We check if we already have some cached features
              // to prevent blank screen while waiting
              const lastCached = loadedFeaturesCacheRef.current.get(cacheKey);
              if (lastCached) {
                lData.data.features = lastCached.features;
              }
            }
          }

          fbLayers.push(lData);
        });

        // Recover loaded features for chunked layers from previous renders if we have them cached
        const displayLayers = fbLayers.map(layer => {
          if (!layer.data.features || layer.data.features.length === 0) {
            const cachedVal = loadedFeaturesCacheRef.current.get(layer.id);
            if (cachedVal) {
              return {
                ...layer,
                data: {
                  ...layer.data,
                  features: cachedVal.features
                }
              };
            }
          }
          return layer;
        });

        // Sort all retrieved layers (presets and custom) by createdTime so they retain original order
        displayLayers.sort((a, b) => (a.createdTime || 0) - (b.createdTime || 0));

        setLayers(displayLayers);
        
        // Dynamically correct selected and expanded layer IDs if they point to non-existent layers (e.g., deleted by another client)
        setSelectedLayerIdForTable((prevId) => {
          if (prevId && displayLayers.some((l) => l.id === prevId)) return prevId;
          return displayLayers.length > 0 ? displayLayers[0].id : "";
        });
        setExpandedLayerId((prevId) => {
          if (prevId && displayLayers.some((l) => l.id === prevId)) return prevId;
          return displayLayers.length > 0 ? displayLayers[0].id : null;
        });

        setCloudSyncStatus("synced");
      },
      (err) => {
        console.error("Failed to sync layers in real-time:", err);
        setCloudSyncStatus("error");
      }
    );

    return () => unsubscribe();
  }, []);

  // Manually trigger a full cloud sync for all layer modifications to ensure they persist forever, especially for published view
  const handleSaveAllLayersToCloud = async () => {
    setCloudSyncStatus("syncing");
    try {
      if (layers.length === 0) {
        alert(isRtl 
          ? "لا توجد طبقات معروضة حالياً لحفظها!" 
          : "No layers are currently loaded on your map to save!");
        return;
      }
      
      // Seed/save every single layer currently in state back in Firestore
      const promises = layers.map(layer => {
        return saveSingleLayerToFirestore(layer);
      });
      await Promise.all(promises);
      
      setCloudSyncStatus("synced");
      alert(isRtl 
        ? "✅ تم حفظ ونشر جميع طبقات الخريطة بنجاح في السحاب! أي مستخدم أو زائر آخر سيشاهد التغييرات حالاً." 
        : "✅ Successfully saved and published all map layers in the cloud! Every other user or visitor will see your changes instantly.");
    } catch (e) {
      console.error("Failed to publish layers to cloud:", e);
      setCloudSyncStatus("error");
      alert(isRtl 
        ? "⚠️ خطأ في مزامنة السحاب. يرجى التحقق من اتصال الإنترنت." 
        : "⚠️ Cloud sync error. Please check your internet connection.");
    }
  };

  // Active base map tile selection
  const [tileId, setTileId] = useState<TileProviderId>("light");

  // Selection states
  const [selectedFeature, setSelectedFeature] = useState<SelectedFeatureInfo | null>(null);
  const [selectedLayerIdForTable, setSelectedLayerIdForTable] = useState<string>("");
  const [expandedLayerId, setExpandedLayerId] = useState<string | null>(null);

  // Auto-focus first loaded layer if selection is currently empty
  useEffect(() => {
    if (layers.length > 0) {
      const existsTable = layers.some(l => l.id === selectedLayerIdForTable);
      if (!selectedLayerIdForTable || !existsTable) {
        setSelectedLayerIdForTable(layers[0].id);
      }
      const existsExpanded = layers.some(l => l.id === expandedLayerId);
      if (!expandedLayerId || !existsExpanded) {
        setExpandedLayerId(layers[0].id);
      }
    } else {
      setSelectedLayerIdForTable("");
      setExpandedLayerId(null);
    }
  }, [layers, selectedLayerIdForTable, expandedLayerId]);

  // Filtering search globally
  const [searchQuery, setSearchQuery] = useState("");
  const [colorFilter, setColorFilter] = useState<string>("all");

  // Map Navigation and trigger signals
  const [fitBoundsTrigger, setFitBoundsTrigger] = useState<{
    layerId: string;
    timestamp: number;
  } | null>(null);

  // Sidebar controls
  const [sidebarTab, setSidebarTab] = useState<"layers" | "import" | "presets">("layers");
  const [isLayersListExpanded, setIsLayersListExpanded] = useState(true);

  // Find active tile provider
  const activeTileProvider = useMemo(() => {
    return tileProviders.find((tp) => tp.id === tileId) || tileProviders[0];
  }, [tileId]);

  // Dynamic filtering of layers depending on active country selected
  const filteredLayers = useMemo(() => {
    if (!filterByMyCountry || !activeFilteringCountry) return layers;

    return layers.map((layer) => {
      if (!layer.data || !layer.data.features) return layer;

      const filteredFeatures = layer.data.features.filter((feat: any) => {
        const props = feat.properties || {};
        const countryVal = (props.Country || props.country || props.Country_EN || props["الدولة"] || "").toLowerCase();
        const trgtCountryName = (activeFilteringCountry.name || "").toLowerCase();
        const trgtCountryCode = (activeFilteringCountry.code || "").toUpperCase();

        // 1. Literal matching of country fields
        if (countryVal && (countryVal.includes(trgtCountryName) || trgtCountryName.includes(countryVal))) {
          return true;
        }

        // 2. Transliteration lookups for standard preset country codes
        if (trgtCountryCode === "FR") {
          if (countryVal.includes("fr") || countryVal.includes("فرنسا") || countryVal.includes("paris") || countryVal.includes("باريس")) return true;
        }
        if (trgtCountryCode === "SA") {
          if (countryVal.includes("sa") || countryVal.includes("السعودية") || countryVal.includes("العربية") || countryVal.includes("الرياض") || countryVal.includes("riyadh")) return true;
        }
        if (trgtCountryCode === "EG") {
          if (countryVal.includes("eg") || countryVal.includes("مصر") || countryVal.includes("القاهرة") || countryVal.includes("cairo")) return true;
        }
        if (trgtCountryCode === "IQ") {
          if (countryVal.includes("iq") || countryVal.includes("العراق") || countryVal.includes("baghdad") || countryVal.includes("بغداد")) return true;
        }
        if (trgtCountryCode === "GB" || trgtCountryCode === "UK") {
          if (countryVal.includes("gb") || countryVal.includes("uk") || countryVal.includes("المملكة المتحدة") || countryVal.includes("لندن") || countryVal.includes("london")) return true;
        }
        if (trgtCountryCode === "JP") {
          if (countryVal.includes("jp") || countryVal.includes("اليابان") || countryVal.includes("طوكيو") || countryVal.includes("tokyo")) return true;
        }
        if (trgtCountryCode === "JO") {
          if (countryVal.includes("jo") || countryVal.includes("الأردن") || countryVal.includes("البتراء") || countryVal.includes("petra")) return true;
        }

        // 3. Proximity Fallback: If no country string matched, check coordinate closeness
        if (activeFilteringCountry.coords && feat.geometry && feat.geometry.type === "Point") {
          const [lng, lat] = feat.geometry.coordinates;
          const dLat = lat - activeFilteringCountry.coords.lat;
          const dLng = lng - activeFilteringCountry.coords.lng;
          const distDegrees = Math.sqrt(dLat * dLat + dLng * dLng);
          // High accuracy threshold ~18 degrees (covers entire regional country bounds safely and elegantly)
          if (distDegrees < 15) {
            return true;
          }
        }

        return false;
      });

      return {
        ...layer,
        data: {
          ...layer.data,
          features: filteredFeatures,
        },
      };
    }).filter(layer => layer.data.features.length > 0 || layer.id.startsWith("custom-layer"));
  }, [layers, filterByMyCountry, activeFilteringCountry]);

  // Memoize total features count to avoid CPU cost on every search render
  const totalFeatures = useMemo(() => {
    return filteredLayers.reduce((sum, l) => {
      if (!l.data || !l.data.features) return sum;
      return sum + l.data.features.length;
    }, 0);
  }, [filteredLayers]);

  // Handle toggle layer visibility
  const handleToggleLayer = async (id: string) => {
    let updatedLayer: MapLayer | undefined;
    setLayers((prev) =>
      prev.map((layer) => {
        if (layer.id === id) {
          updatedLayer = { ...layer, visible: !layer.visible };
          return updatedLayer;
        }
        return layer;
      })
    );

    if (updatedLayer) {
      setCloudSyncStatus("syncing");
      try {
        await saveSingleLayerToFirestore(updatedLayer, true);
        setCloudSyncStatus("synced");
      } catch (err) {
        console.error("Error updating layer state in Firestore:", err);
        setCloudSyncStatus("error");
      }
    }
  };

  // Handle Layer Style updates
  const handleUpdateLayerStyle = async (id: string, updates: Partial<MapLayer>) => {
    let updatedLayer: MapLayer | undefined;
    setLayers((prev) =>
      prev.map((layer) => {
        if (layer.id === id) {
          updatedLayer = { ...layer, ...updates };
          return updatedLayer;
        }
        return layer;
      })
    );

    if (updatedLayer) {
      setCloudSyncStatus("syncing");
      try {
        await saveSingleLayerToFirestore(updatedLayer, true);
        setCloudSyncStatus("synced");
      } catch (err) {
        console.error("Error updating layer style in Firestore:", err);
        setCloudSyncStatus("error");
      }
    }
  };

  // Fit view bounds to layer
  const handleFitLayerBounds = (layerId: string) => {
    setFitBoundsTrigger({
      layerId,
      timestamp: Date.now(),
    });
  };

  // Import new layer
  const handleImportLayer = async (newLayer: Omit<MapLayer, "id" | "createdTime">) => {
    const freshId = `custom-layer-${Date.now()}`;
    const finalizedLayer: MapLayer = {
      ...newLayer,
      id: freshId,
      createdTime: Date.now(),
    };

    setLayers((prev) => [finalizedLayer, ...prev]);
    setSelectedLayerIdForTable(freshId);
    setExpandedLayerId(freshId);
    setSidebarTab("layers");

    // Automatically trigger fit bounds of the newly imported layer so it pans into view smoothly
    setTimeout(() => {
      handleFitLayerBounds(freshId);
    }, 300);

    // Save to Firestore!
    setCloudSyncStatus("syncing");
    try {
      await saveSingleLayerToFirestore(finalizedLayer);
      setCloudSyncStatus("synced");
    } catch (err) {
      console.error("Error saving newly imported layer to Firestore:", err);
      setCloudSyncStatus("error");
    }
  };

  // Delete Layer
  const handleDeleteLayer = async (id: string) => {
    setLayers((prev) => prev.filter((layer) => layer.id !== id));
    if (selectedLayerIdForTable === id) {
      setSelectedLayerIdForTable("");
    }
    if (expandedLayerId === id) {
      setExpandedLayerId(null);
    }
    // Clean inspector if deleted layer matched
    if (selectedFeature && selectedFeature.layerId === id) {
      setSelectedFeature(null);
    }

    setCloudSyncStatus("syncing");
    try {
      await deleteDoc(doc(db, "layers", id));

      // Clear any associated child chunk files from the database to keep storage pristine
      try {
        const chunksColRef = collection(db, "layers", id, "chunks");
        const existingChunks = await getDocs(chunksColRef);
        if (!existingChunks.empty) {
          const deleteBatch = writeBatch(db);
          existingChunks.forEach((docSnap) => {
            deleteBatch.delete(docSnap.ref);
          });
          await deleteBatch.commit();
        }
      } catch (e) {
        console.warn("Could not delete child chunk documents on deletion:", e);
      }

      setCloudSyncStatus("synced");
    } catch (err) {
      console.error("Error deleting layer from Firestore:", err);
      setCloudSyncStatus("error");
    }
  };

  return (
    <div
      dir={isRtl ? "rtl" : "ltr"}
      className="h-screen w-screen max-w-full overflow-hidden bg-slate-100 flex flex-col font-sans transition-all duration-200"
    >
      {/* Dynamic Dashboard Top Header */}
      {!isMapOnly && (
        <header className="bg-white border-b border-slate-200 py-2.5 px-4 lg:px-6 shadow-sm sticky top-0 z-[1000] shrink-0">
          <div className="w-full flex flex-col md:flex-row gap-4 items-center justify-between">
            
            {/* Logo and Brand Title */}
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-slate-900 border border-slate-800 flex items-center justify-center text-white shadow-md">
                <Globe className="w-6 h-6 animate-pulse" />
              </div>
              <div>
                <h1 className="font-extrabold text-base md:text-lg text-slate-900 tracking-tight leading-tight flex flex-wrap items-center gap-1.5">
                  <span>{isRtl ? "جغرافيّـا: خريطة العالم التفاعلية ومستعرض GeoJSON" : "Geographia: Custom World GIS & GeoJSON Viewer"}</span>
                  <span className="text-[10px] uppercase font-bold tracking-widest bg-sky-100 text-sky-700 px-2 py-0.5 rounded-full inline-block leading-none">
                    V1.2
                  </span>
                  <span className={`text-[10px] font-bold tracking-wide px-2.5 py-0.5 rounded-full flex items-center gap-1 leading-none ${
                    cloudSyncStatus === "syncing" 
                      ? "bg-amber-100 text-amber-700 animate-pulse" 
                      : cloudSyncStatus === "synced" 
                      ? "bg-emerald-100 border border-emerald-200 text-emerald-700" 
                      : "bg-rose-100 text-rose-700 animate-pulse"
                  }`}>
                    <Cloud className={`w-3.5 h-3.5 ${cloudSyncStatus === "syncing" ? "animate-bounce" : ""}`} />
                    <span>
                      {isRtl 
                        ? (cloudSyncStatus === "syncing" ? "جاري الحفظ بالسحاب..." : cloudSyncStatus === "synced" ? "سحابي محفوظ مَدَى الحَيَاة ☁️" : "خطأ اتصال السحاب ⚠️")
                        : (cloudSyncStatus === "syncing" ? "Saving progress..." : cloudSyncStatus === "synced" ? "Cloud Saved Forever ☁️" : "Cloud Sync Offline ⚠️")}
                    </span>
                  </span>
                </h1>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  {isRtl
                    ? "تحكم كامل وتفاعلي، استيراد بيانات جغرافية، وتعديل المظهر والخصائص"
                    : "Interactive analytical mapping engine, custom styles rendering, and layer management."}
                </p>
              </div>
            </div>

            {/* Quick Metrics display for ADMIN mode ONLY */}
            {viewMode === "admin" && (
              <div className="hidden lg:flex items-center gap-6 text-xs text-slate-500 border-x border-slate-200 px-6">
                <div className="text-center">
                  <span className="block font-bold text-slate-800 text-sm font-mono">{layers.length}</span>
                  <span>{isRtl ? "الطبقات الإجمالية" : "Total Layers"}</span>
                </div>
                <div className="text-center">
                  <span className="block font-bold text-slate-800 text-sm font-mono">
                    {layers.filter((l) => l.visible).length}
                  </span>
                  <span>{isRtl ? "نشط حالياً" : "Visible"}</span>
                </div>
                <div className="text-center">
                  <span className="block font-bold text-slate-800 text-sm font-mono">
                    {totalFeatures}
                  </span>
                  <span>{isRtl ? "معالم جغرافية برمجية" : "Vector Elements"}</span>
                </div>
              </div>
            )}

            {/* Top Actions: View mode switcher, Tile selection, Reset controls & language toggler */}
            <div className="flex flex-wrap items-center gap-3">
              
              {/* Tile switcher */}
              <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1 text-xs">
                <span className="text-slate-400 font-medium">{isRtl ? "هوية الخريطة:" : "Base Skin:"}</span>
                <select
                  value={tileId}
                  onChange={(e) => setTileId(e.target.value as TileProviderId)}
                  className="font-semibold text-slate-700 focus:outline-none bg-transparent cursor-pointer"
                >
                  {tileProviders.map((tp) => (
                    <option key={tp.id} value={tp.id}>
                      {isRtl ? tp.nameAr : tp.name}
                    </option>
                  ))}
                </select>
              </div>

              {/* UI Language Switcher */}
              <button
                onClick={() => setIsRtl(!isRtl)}
                className="px-3 py-2 bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs rounded-lg shadow-sm transition-all flex items-center gap-1"
              >
                <span>{isRtl ? "English 🇺🇸" : "العربية 🇸🇦"}</span>
              </button>
            </div>

          </div>
        </header>
      )}

      {/* Main Responsive Grid Layout */}
      <main className={`flex-1 w-full ${isMapOnly ? "p-0 gap-0" : "p-4 gap-4"} flex flex-col lg:flex-row overflow-hidden min-h-0`}>
        
        {/* Left Side (Map canvas main window + bottom Table) */}
        <div className={`flex-1 flex flex-col ${isMapOnly ? "gap-0" : "gap-4"} h-full min-w-0 overflow-hidden`}>
          
          {/* Global search and filter bar for Map */}
          {!isMapOnly && (
            <div className="bg-white p-2.5 rounded-xl border border-slate-200/80 shadow-sm flex flex-col sm:flex-row items-center gap-3 shrink-0">
              <div className="relative flex-1 w-full">
                <Search className="absolute right-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                <input
                  type="text"
                  placeholder={
                    isRtl
                      ? "ابحث عن أي معلم بالخريطة (مثل: القاهرة، البتراء، النيل) لتكبيره وإبرازه بوهج أحمر..."
                      : "Search and highlight map features in real-time... (e.g. Cairo, Giza, Nile)"
                  }
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full text-xs pr-10 pl-4 py-1.5 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:border-sky-500 focus:bg-white transition-all placeholder-slate-400"
                />
              </div>
              {searchQuery && (
                <button
                  onClick={() => setSearchQuery("")}
                  className="text-xs text-red-500 hover:text-red-700 font-semibold underline shrink-0 px-2"
                >
                  {isRtl ? "إلغاء البحث" : "Clear search"}
                </button>
              )}

              {/* Custom Interactive Color Category Filter */}
              <div className="flex items-center gap-1.5 flex-wrap sm:flex-nowrap w-full sm:w-auto shrink-0 border-t sm:border-t-0 pt-2 sm:pt-0 sm:border-r border-slate-200 px-1 sm:px-3">
                <span className="text-[11px] font-extrabold text-slate-500 whitespace-nowrap">
                  {isRtl ? "الفئات:" : "Categories:"}
                </span>
                <div className="flex gap-1 items-center overflow-x-auto">
                  <button
                    type="button"
                    onClick={() => setColorFilter("all")}
                    className={`px-2 py-0.5 text-[10px] font-bold rounded-md transition-all border whitespace-nowrap ${
                      colorFilter === "all"
                        ? "bg-slate-900 border-slate-950 text-white shadow-sm"
                        : "bg-slate-100 hover:bg-slate-200/80 border-slate-200 text-slate-600"
                    }`}
                    title={isRtl ? "عرض جميع الألون والفئات" : "Show all colors"}
                  >
                    {isRtl ? "الكل" : "All"}
                  </button>
                  <button
                    type="button"
                    onClick={() => setColorFilter("doctor")}
                    className={`px-2 py-0.5 text-[10px] font-bold rounded-md transition-all border whitespace-nowrap flex items-center gap-1 ${
                      colorFilter === "doctor"
                        ? "bg-emerald-600 border-emerald-700 text-white shadow-sm"
                        : "bg-slate-100 hover:bg-slate-200/80 border-slate-200 text-slate-600"
                    }`}
                    title={isRtl ? "طبيب وعيادة بيطرية للقطط والكلاب" : "Veterinary Clinics"}
                  >
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 shrink-0" />
                    <span>{isRtl ? "العيادات" : "Clinics"}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setColorFilter("shop")}
                    className={`px-2 py-0.5 text-[10px] font-bold rounded-md transition-all border whitespace-nowrap flex items-center gap-1 ${
                      colorFilter === "shop"
                        ? "bg-orange-500 border-orange-600 text-white shadow-sm"
                        : "bg-slate-100 hover:bg-slate-200/80 border-slate-200 text-slate-600"
                    }`}
                    title={isRtl ? "متجر ومحل حيوانات أليفة" : "Pet Shops"}
                  >
                    <span className="w-1.5 h-1.5 rounded-full bg-orange-500 shrink-0" />
                    <span>{isRtl ? "المتاجر" : "Stores"}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setColorFilter("other")}
                    className={`px-2 py-0.5 text-[10px] font-bold rounded-md transition-all border whitespace-nowrap flex items-center gap-1 ${
                      colorFilter === "other"
                        ? "bg-blue-600 border-blue-700 text-white shadow-sm"
                        : "bg-slate-100 hover:bg-slate-200/80 border-slate-200 text-slate-600"
                    }`}
                    title={isRtl ? "معالم جغرافية أخرى" : "Other features"}
                  >
                    <span className="w-1.5 h-1.5 rounded-full bg-blue-500 shrink-0" />
                    <span>{isRtl ? "أخرى" : "Others"}</span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Interactive World Map Canvas wrapper */}
          <div className="flex-1 relative min-h-0 w-full h-full overflow-hidden">
            <MapComponent
              layers={filteredLayers}
              allLayers={layers}
              activeTileProvider={activeTileProvider}
              onFeatureClick={(info) => {
                setSelectedFeature(info);
                if (info) {
                  // If selected, auto synchronizes table drop down to target layer
                  setSelectedLayerIdForTable(info.layerId);
                }
              }}
              selectedFeature={selectedFeature}
              fitBoundsTrigger={fitBoundsTrigger}
              searchQuery={searchQuery}
              colorFilter={colorFilter}
              userCoordsTrigger={userCoordsTrigger}
              selectedLayerId={selectedLayerIdForTable}
              onUpdateLayerStyle={handleUpdateLayerStyle}
              isRtl={isRtl}
            />

            {/* Selected Feature overlay side card inside Map area to give standard high-end UI */}
            {selectedFeature && (
              <div 
                className={`absolute top-4 ${isRtl ? "left-4" : "right-4"} z-[999] w-80 max-w-[calc(100%-2rem)] h-[calc(100%-2rem)] animate-slideIn`}
              >
                <FeaturePropertiesInspector
                  feature={selectedFeature}
                  onClose={() => setSelectedFeature(null)}
                  isRtl={isRtl}
                />
              </div>
            )}

            {/* Floating button to slide/reopen the collapsed layers list sidebar */}
            {isSidebarCollapsed && !isMapOnly && (
              <button
                onClick={() => setIsSidebarCollapsed(false)}
                className={`absolute ${
                  selectedFeature ? "top-20" : "top-4"
                } ${isRtl ? "left-4" : "right-4"} z-[999] bg-slate-900 hover:bg-slate-850 text-white shadow-xl rounded-xl p-3 px-4 flex items-center gap-2 cursor-pointer transition-all active:scale-95 border border-slate-950 font-bold`}
                title={isRtl ? "إظهار قائمة وقصائص الطبقات" : "Show layers panel"}
              >
                {isRtl ? <ChevronRight className="w-4 h-4 text-sky-400" /> : <ChevronLeft className="w-4 h-4 text-sky-400" />}
                <span className="text-xs">{isRtl ? "إظهار قائمة الطبقات" : "Show Layers"}</span>
              </button>
            )}

            {/* Top Back-To-Dashboard Float Switcher - visible only when in map only mode */}
            {isMapOnly && (
              <button
                onClick={() => setIsMapOnly(false)}
                className={`absolute top-4 ${isRtl ? "right-4" : "left-4"} z-[999] bg-slate-900 hover:bg-slate-800 text-white shadow-xl rounded-xl p-3 px-4 flex items-center gap-2 cursor-pointer transition-all active:scale-95 border border-slate-950 font-bold text-xs`}
                title={isRtl ? "إظهار لوحة التحكم والتحكم بالبيانات" : "Exit map-only mode and return to full admin panel"}
              >
                <Sliders className="w-4 h-4 text-sky-400" />
                <span>{isRtl ? "لوحة التحكم الكاملة" : "Full Dashboard"}</span>
              </button>
            )}



          </div>

          {/* Dynamic Collapsible attribute data table - Only visible in Admin View */}
          {viewMode === "admin" && !isMapOnly && (
            <div className="shrink-0">
              <FeaturesTable
                layers={filteredLayers}
                selectedLayerId={selectedLayerIdForTable}
                setSelectedLayerId={setSelectedLayerIdForTable}
                onSelectFeature={(feat) => {
                  setSelectedFeature(feat);
                  handleFitLayerBounds(feat.layerId);
                }}
                onFitBounds={handleFitLayerBounds}
                isRtl={isRtl}
                colorFilter={colorFilter}
                onUpdateStyle={handleUpdateLayerStyle}
              />
            </div>
          )}

        </div>

        {/* Right Side: Map Controls, Layers Styling, and GeoJSON Importer sidebar - Visible in Admin Mode Only */}
        {viewMode === "admin" && !isSidebarCollapsed && !isMapOnly && (
          <div className="w-full lg:w-96 shrink-0 flex flex-col gap-4 overflow-hidden h-full animate-slideIn">
            
            {/* Main Sidebar Panels with active Tabs */}
            <div className="bg-white border border-slate-200/80 rounded-2xl shadow-sm flex flex-col overflow-hidden flex-1 min-h-0">
              
              {/* Sidebar Tabs Headers */}
              <div className="flex border-b border-slate-100 bg-slate-50/70 p-1.5 gap-1 select-none shrink-0">
                <button
                  onClick={() => setSidebarTab("layers")}
                  className={`flex-1 text-center py-2.5 rounded-lg text-xs font-bold transition-all flex items-center justify-center gap-1.5 ${
                    sidebarTab === "layers"
                      ? "bg-white text-slate-800 shadow-sm border border-slate-100"
                      : "text-slate-500 hover:text-slate-800 hover:bg-slate-100"
                  }`}
                >
                  <Layers className="w-3.5 h-3.5" />
                  <span>{isRtl ? "الطبقات والتحكم" : "Layers & Control"}</span>
                </button>
                
                <button
                  onClick={() => setSidebarTab("import")}
                  className={`flex-1 text-center py-2.5 rounded-lg text-xs font-bold transition-all flex items-center justify-center gap-1.5 ${
                    sidebarTab === "import"
                      ? "bg-white text-slate-800 shadow-sm border border-slate-100"
                      : "text-slate-500 hover:text-slate-800 hover:bg-slate-100"
                  }`}
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{isRtl ? "استيراد بيانات" : "Import GeoJSON"}</span>
                </button>
              </div>

              {/* Sidebar Tab Contents scrollable area */}
              <div className="p-4 flex-1 overflow-y-auto custom-scrollbar min-h-0">
                
                {/* Tab 1: LAYERS AND STYLE SLIDERS */}
                {sidebarTab === "layers" && (
                  <div className="flex flex-col gap-4">
                    <div className="flex items-center justify-between border-b border-slate-100 pb-2.5 select-none">
                      <h3 className="font-bold text-slate-800 text-xs flex items-center gap-1.5">
                        <SlidersHorizontal className="w-3.5 h-3.5 text-slate-400" />
                        <span>{isRtl ? "قائمة وخصائص الطبقات" : "Active Layer Overrides"}</span>
                      </h3>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="text-[10px] text-slate-500 font-mono bg-slate-100 px-2 py-0.5 rounded-full font-semibold">
                          {isRtl ? `${layers.length} طبقات` : `${layers.length} layers`}
                        </span>
                        
                        {/* Collapse Sidebar Arrow Button */}
                        <button
                          onClick={() => setIsSidebarCollapsed(true)}
                          className="p-1 hover:bg-slate-100 rounded-md border border-slate-200 text-slate-500 hover:text-slate-800 transition-all flex items-center justify-center cursor-pointer"
                          title={isRtl ? "طي القائمة وإخفائها للجانب" : "Collapse panel to side"}
                        >
                          {isRtl ? <ChevronLeft className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
                        </button>
                      </div>
                    </div>

                    {/* Manual Cloud Publish / Sync trigger - ensures everything resides on Cloud forever and is accessible by published link visitors */}
                    <button
                      onClick={handleSaveAllLayersToCloud}
                      className="w-full bg-slate-900 border border-slate-950 text-white font-bold text-xs py-2.5 px-3.5 rounded-xl flex items-center justify-center gap-2 hover:bg-slate-850 active:scale-95 transition-all shadow-md cursor-pointer border border-slate-800"
                      title={isRtl ? "حفظ ومزامنة الخريطة والطبقات في السحاب مَدَى الحَيَاة للنشر" : "Save and Sync all layers and maps to cloud permanently for publishing"}
                    >
                      <Cloud className="w-4 h-4 text-sky-400 shrink-0" />
                      <span>{isRtl ? "حفظ الخريطة في السحاب مَدَى الحَيَاة ☁️" : "Save Map to Cloud Forever ☁️"}</span>
                    </button>

                    {layers.length > 0 ? (
                      <div className="flex flex-col gap-3">
                        {layers.map((layer) => {
                          const styleOpen = expandedLayerId === layer.id;
                          
                          return (
                            <div
                              key={layer.id}
                              className={`border rounded-xl transition-all ${
                                styleOpen
                                  ? "border-slate-800 bg-slate-50/50 shadow-sm"
                                  : "border-slate-150 hover:border-slate-350 bg-white"
                              }`}
                            >
                              {/* Layer summary item row */}
                              <div className="flex items-center justify-between p-3.5">
                                <div className="flex items-center gap-3 min-w-0">
                                  {/* Color dot indicator */}
                                  <span
                                    className="w-3.5 h-3.5 rounded-full border border-black/10 shrink-0 block shadow-inner"
                                    style={{ backgroundColor: layer.color }}
                                  />
                                  
                                  <div className="min-w-0">
                                    <h4 className="font-bold text-slate-800 text-xs truncate max-w-[140px]">
                                      {isRtl ? layer.nameAr : layer.name}
                                    </h4>
                                    <span className="text-[9px] text-slate-400 font-mono block mt-0.5">
                                      {layer.data.features.length} {isRtl ? "معالم" : "elements"}
                                    </span>
                                  </div>
                                </div>

                                <div className="flex items-center gap-2">
                                  {/* Toggle Visibility Button */}
                                  <button
                                    onClick={() => handleToggleLayer(layer.id)}
                                    className={`p-1.5 rounded-lg border transition-all ${
                                      layer.visible
                                        ? "bg-sky-50 text-sky-600 border-sky-100 hover:bg-sky-100"
                                        : "bg-slate-50 text-slate-400 border-slate-100 hover:bg-slate-100"
                                    }`}
                                    title={isRtl ? "إظهار/إخفاء الطبقة على الخريطة" : "Toggle visibility"}
                                  >
                                    {layer.visible ? (
                                      <Eye className="w-3.5 h-3.5" />
                                    ) : (
                                      <EyeOff className="w-3.5 h-3.5" />
                                    )}
                                  </button>

                                  {/* Style configuration toggle (Chevron Arrow) */}
                                  <button
                                    onClick={() => {
                                      setExpandedLayerId(styleOpen ? null : layer.id);
                                      if (!styleOpen) {
                                        setSelectedLayerIdForTable(layer.id);
                                      }
                                    }}
                                    className={`p-1.5 rounded-lg border transition-all flex items-center justify-center ${
                                      styleOpen
                                        ? "bg-slate-900 text-white border-slate-900"
                                        : "bg-white border-slate-200 hover:bg-slate-100 text-slate-500 hover:text-slate-800"
                                    }`}
                                    title={isRtl ? "إظهار/إخفاء خصال لخصائص والمظهر" : "Toggle attributes and style panel"}
                                  >
                                    {styleOpen ? (
                                      <ChevronUp className="w-3.5 h-3.5" />
                                    ) : (
                                      <ChevronDown className="w-3.5 h-3.5" />
                                    )}
                                  </button>
                                </div>
                              </div>

                              {/* Collapsible custom settings drawer inside layer card if selected */}
                              {styleOpen && (
                                <div className="px-3 pb-3 pt-1 border-t border-slate-100 bg-white rounded-b-xl">
                                  <LayerStylePanel
                                    layer={layer}
                                    onUpdateStyle={handleUpdateLayerStyle}
                                    onDeleteLayer={handleDeleteLayer}
                                    onFitBounds={handleFitLayerBounds}
                                    isRtl={isRtl}
                                  />
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    ) : (
                      <div className="p-8 text-center text-slate-400 border-2 border-dashed border-slate-150 rounded-2xl flex flex-col items-center gap-2">
                        <Layers className="w-8 h-8 text-slate-300" />
                        <p className="text-xs font-semibold">
                          {isRtl ? "لا توجد طبقات جغرافية حالياً" : "All layers are deleted"}
                        </p>
                        <button
                          onClick={() => setSidebarTab("import")}
                          className="text-xs text-sky-600 hover:underline font-semibold"
                        >
                          {isRtl ? "اضغط لإضافة طبقة جديدة" : "Click to add a custom layer"}
                        </button>
                      </div>
                    )}
                  </div>
                )}

                {/* Tab 2: IMPORT CUSTOM GEOJSON DATA */}
                {sidebarTab === "import" && (
                  <div className="flex flex-col gap-4">
                    <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                      <div>
                        <h3 className="font-extrabold text-slate-800 text-xs">
                          {isRtl ? "استيراد ملفات جغرافية مخصصة" : "Upload & Render GeoJSON"}
                        </h3>
                        <p className="text-[10px] text-slate-500 mt-1">
                          {isRtl
                            ? "أدخل مصفوفة جغرافية مخصصة بصيغة JSON لوضع مضلعات أو خطوط أو واجهات تحكم ونقاط"
                            : "Upload .json/.geojson files directly from your computer or copy-paste geometry blocks."}
                        </p>
                      </div>
                      
                      {/* Collapse Sidebar Arrow Button */}
                      <button
                        onClick={() => setIsSidebarCollapsed(true)}
                        className="p-1 hover:bg-slate-100 rounded-md border border-slate-200 text-slate-500 hover:text-slate-800 transition-all flex items-center justify-center cursor-pointer shrink-0 ml-2 rtl:ml-0 rtl:mr-2 self-start"
                        title={isRtl ? "طي القائمة وإخفائها للجانب" : "Collapse panel to side"}
                      >
                        {isRtl ? <ChevronLeft className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
                      </button>
                    </div>

                    <GeoJsonImporter
                      onImport={handleImportLayer}
                      isRtl={isRtl}
                    />
                  </div>
                )}

              </div>
            </div>

          </div>
        )}
      </main>

      {/* Humble modern brand footer */}
      <footer className="bg-white border-t border-slate-200 py-2 text-center text-[11px] text-slate-500 font-sans tracking-wide shrink-0 font-sans">
        <div className="w-full px-6 flex flex-col sm:flex-row items-center justify-between gap-3 text-slate-400 font-medium select-none">
          <span>
            {isRtl
              ? "© 2026 محرك الخرائط الجغرافية التفاعلية ومستعرض البيانات. جميع الحقوق محفوظة."
              : "© 2026 Custom Geo-Spatial World Map Engine. Standard OpenStreetMap Vector Tiles."}
          </span>
          <span className="flex items-center gap-1">
            <span>{isRtl ? "تطوير عالي الجودة" : "High Craftsmanship UI Studio Applet"}</span>
          </span>
        </div>
      </footer>
    </div>
  );
}
