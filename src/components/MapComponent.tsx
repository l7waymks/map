import { useEffect, useRef, useState } from "react";
import * as L from "leaflet";
import { MapLayer, SelectedFeatureInfo, TileProvider } from "../types";
import { MapPin, Pencil, Trash2, Check, X, HelpCircle, Layers, PlusCircle, Navigation, Sparkles, Plus, Play } from "lucide-react";

interface MapComponentProps {
  layers: MapLayer[];
  allLayers?: MapLayer[];
  activeTileProvider: TileProvider;
  onFeatureClick: (info: SelectedFeatureInfo | null) => void;
  selectedFeature: SelectedFeatureInfo | null;
  fitBoundsTrigger: { layerId: string; timestamp: number } | null;
  searchQuery: string;
  colorFilter: string;
  userCoordsTrigger?: { lat: number; lng: number; timestamp: number } | null;
  selectedLayerId?: string;
  onUpdateLayerStyle?: (id: string, updates: Partial<MapLayer>) => Promise<void> | void;
  isRtl?: boolean;
}

const categoryCache = new WeakMap<any, "doctor" | "shop" | "other" | null>();
const emojiCache = new WeakMap<any, string>();
const labelCache = new WeakMap<any, string>();
const labelSpecifiedCache = new WeakMap<any, Map<string, string>>();
const searchMatchCache = new WeakMap<any, { query: string; matches: boolean }>();

const getFeatureLabel = (feature: any, specifiedField?: string): string => {
  if (!feature || !feature.properties) return "";

  if (specifiedField) {
    let specMap = labelSpecifiedCache.get(feature);
    if (!specMap) {
      specMap = new Map<string, string>();
      labelSpecifiedCache.set(feature, specMap);
    }
    const cachedSpec = specMap.get(specifiedField);
    if (cachedSpec !== undefined) return cachedSpec;

    const props = feature.properties;
    let baseLabel = "";
    if (props[specifiedField] !== undefined) {
      baseLabel = String(props[specifiedField]);
    }
    const category = getFeatureCategory(feature);
    const emoji = category === "doctor" ? "🩺 " : category === "shop" ? "🛍️ " : "📍 ";
    const result = emoji + (baseLabel || "معلم جغرافي");
    specMap.set(specifiedField, result);
    return result;
  } else {
    const cachedDefault = labelCache.get(feature);
    if (cachedDefault !== undefined) return cachedDefault;

    const props = feature.properties;
    const category = getFeatureCategory(feature);
    const emoji = category === "doctor" ? "🩺 " : category === "shop" ? "🛍️ " : "📍 ";

    let baseLabel = "";
    // Heuristics to find most descriptive name keys in Arabic or English
    const nameKeys = [
      "الاسم (عربي)",
      "المعلم (عربي)",
      "الإقليم",
      "الاسم",
      "name_ar",
      "name",
      "label",
      "title",
      "Name (EN)",
      "River (EN)",
      "Region (EN)",
    ];
    for (const key of nameKeys) {
      if (props[key] !== undefined && String(props[key]).trim() !== "") {
        baseLabel = String(props[key]);
        break;
      }
    }

    if (!baseLabel) {
      // Fallback search first string property
      for (const key of Object.keys(props)) {
        if (typeof props[key] === "string" && props[key].trim() !== "") {
          baseLabel = props[key];
          break;
        }
      }
    }

    if (!baseLabel) {
      baseLabel = feature.id ? `ID: ${feature.id}` : "معلم جغرافي";
    }

    const result = emoji + baseLabel;
    labelCache.set(feature, result);
    return result;
  }
};

const getFeatureMatchesSearch = (feature: any, layer: MapLayer, queryLower: string): boolean => {
  if (!queryLower) return false;
  const cached = searchMatchCache.get(feature);
  if (cached && cached.query === queryLower) {
    return cached.matches;
  }
  const nameVal = getFeatureLabel(feature, layer.labelField || "");
  const matches = !!(nameVal && nameVal.toLowerCase().includes(queryLower));
  searchMatchCache.set(feature, { query: queryLower, matches });
  return matches;
};

const getFeatureCount = (layer: MapLayer): number => {
  if (!layer || !layer.data) return 0;
  if (layer.data.type === "FeatureCollection" && Array.isArray(layer.data.features)) {
    return layer.data.features.length;
  }
  if (Array.isArray(layer.data)) {
    return layer.data.length;
  }
  return 1;
};

const isFeatureInBounds = (feature: any, bounds: L.LatLngBounds | null): boolean => {
  if (!bounds || !feature || !feature.geometry) return true;
  const geomType = feature.geometry.type;
  const coords = feature.geometry.coordinates;
  if (!coords) return true;

  if (geomType === "Point") {
    return bounds.contains(L.latLng(coords[1], coords[0]));
  }
  
  try {
    if (geomType === "LineString") {
      return coords.some((pt: number[]) => bounds.contains(L.latLng(pt[1], pt[0])));
    }
    if (geomType === "Polygon") {
      // coords[0] contains outer ring coords
      return coords[0].some((pt: number[]) => bounds.contains(L.latLng(pt[1], pt[0])));
    }
    if (geomType === "MultiPolygon") {
      return coords.some((poly: any) => 
        poly[0].some((pt: number[]) => bounds.contains(L.latLng(pt[1], pt[0])))
      );
    }
  } catch (e) {
    // fallback
  }
  return true;
};

const getFeatureCategory = (feature: any): "doctor" | "shop" | "other" => {
  if (!feature || !feature.properties) return "other";
  
  const cached = categoryCache.get(feature);
  if (cached) return cached;

  const props = feature.properties;
  const searchFields = [
    props["النوع"],
    props["الاسم (عربي)"],
    props["Name (EN)"],
    props["التخصص"],
    props["المنتجات"],
    props["الأخصائي"],
    props["الاسم"],
    props["name"],
    props["type"],
    props["category"],
    props["description"],
    props["الوصف"]
  ];

  const valueStr = searchFields
    .filter(val => val !== undefined && val !== null)
    .join(" ")
    .toLowerCase();

  const isDoctor = 
    valueStr.includes("طبيب") || 
    valueStr.includes("بيطر") || 
    valueStr.includes("عيادة") || 
    valueStr.includes("دكتور") || 
    valueStr.includes("doctor") || 
    valueStr.includes("vet") || 
    valueStr.includes("clinic") || 
    valueStr.includes("veterinary");

  if (isDoctor) {
    categoryCache.set(feature, "doctor");
    return "doctor";
  }

  const isShop = 
    valueStr.includes("متجر") || 
    valueStr.includes("محل") || 
    valueStr.includes("مستلزمات") || 
    valueStr.includes("shop") || 
    valueStr.includes("store") || 
    valueStr.includes("market") || 
    valueStr.includes("pet ");

  if (isShop) {
    categoryCache.set(feature, "shop");
    return "shop";
  }

  categoryCache.set(feature, "other");
  return "other";
};

const getFeatureEmoji = (feature: any, layer: MapLayer): string => {
  if (!feature) return "📍";
  
  const cachedEmoji = emojiCache.get(feature);
  if (cachedEmoji !== undefined) return cachedEmoji;

  const category = getFeatureCategory(feature);
  if (category === "doctor") {
    emojiCache.set(feature, "🩺");
    return "🩺";
  }
  if (category === "shop") {
    emojiCache.set(feature, "🛍️");
    return "🛍️";
  }

  // Check specific preset values or name search for extra smart icons
  const props = feature.properties || {};
  const propsStr = JSON.stringify(props).toLowerCase();

  let emoji = "📍";

  // If world capitals
  if (layer.id === "preset-capitals" || propsStr.includes("عاصمة") || propsStr.includes("capital")) {
    if (props["الاسم (عربي)"] === "القاهرة") emoji = "🕌"; 
    else if (props["الاسم (عربي)"] === "طوكيو") emoji = "🗼"; 
    else if (props["الاسم (عربي)"] === "لندن") emoji = "🎡"; 
    else if (props["الاسم (عربي)"] === "باريس") emoji = "🗼"; 
    else if (props["الاسم (عربي)"] === "بغداد") emoji = "👑"; 
    else emoji = "🏛️"; 
  }
  // World Wonders & landmarks
  else if (layer.id === "preset-wonders" || propsStr.includes("معلم") || propsStr.includes("wonder") || propsStr.includes("أثر")) {
    const name = (props["المعلم (عربي)"] || props["name"] || "").toLowerCase();
    if (name.includes("أهرام") || name.includes("pyramid")) emoji = "🔺";
    else if (name.includes("بتراء") || name.includes("petra")) emoji = "🏛️";
    else if (name.includes("كولوسيوم") || name.includes("colosseum")) emoji = "🏟️";
    else if (name.includes("تاج محل") || name.includes("taj")) emoji = "🕌";
    else emoji = "✨";
  }
  // Natural elements
  else if (propsStr.includes("جبل") || propsStr.includes("mountain") || propsStr.includes("قمة")) emoji = "⛰️";
  else if (propsStr.includes("غابة") || propsStr.includes("forest") || propsStr.includes("شجرة")) emoji = "🌲";
  else if (propsStr.includes("نهر") || propsStr.includes("river") || propsStr.includes("بحيرة") || propsStr.includes("lake")) emoji = "💧";
  // Tourism/Food
  else if (propsStr.includes("فندق") || propsStr.includes("hotel")) emoji = "🏨";
  else if (propsStr.includes("مطعم") || propsStr.includes("restaurant") || propsStr.includes("أكل")) emoji = "🍔";
  else if (propsStr.includes("مقهى") || propsStr.includes("cafe") || propsStr.includes("قهوة")) emoji = "☕";
  // Transport
  else if (propsStr.includes("مطار") || propsStr.includes("airport")) emoji = "✈️";
  else if (propsStr.includes("محطة") || propsStr.includes("station")) emoji = "🚉";

  emojiCache.set(feature, emoji);
  return emoji;
};

const getMarkerIcon = (feature: any, layer: MapLayer, matchesSearch: boolean, isHovered: boolean = false) => {
  const category = getFeatureCategory(feature);
  const emoji = getFeatureEmoji(feature, layer);
  let color = layer.color;
  let borderColor = layer.borderColor;

  if (category === "doctor") {
    color = "#10b981"; // Doctor Green
    borderColor = "#064e3b";
  } else if (category === "shop") {
    color = "#f97316"; // Shop Orange
    borderColor = "#7c2d12";
  }

  let radius = layer.radius || 10;
  if (matchesSearch) radius += 5;
  if (isHovered) radius += 4;

  const diameter = radius * 2 + 10;
  const outlineColor = matchesSearch ? "#ef4444" : borderColor;
  const borderWidth = matchesSearch ? 3 : 2;
  
  const scaleClass = isHovered ? "scale-125 shadow-lg" : matchesSearch ? "scale-115" : "scale-100";
  const ringClass = matchesSearch ? "ring-4 ring-red-500/30 animate-pulse" : "";

  return L.divIcon({
    className: "custom-leaflet-emoji-marker",
    html: `
      <div class="relative flex items-center justify-center transition-all duration-300 ${scaleClass} ${ringClass}" 
           style="width: ${diameter}px; height: ${diameter}px;">
        ${matchesSearch ? `
          <div class="absolute -inset-2 bg-red-400/30 rounded-full animate-ping"></div>
        ` : ""}
        <div class="absolute inset-1 rounded-full flex items-center justify-center shadow-md select-none border" 
             style="background-color: ${color}; border-color: ${outlineColor}; border-width: ${borderWidth}px;">
          <span style="font-size: ${(radius - 1) * 1.15}px; line-height: 1;" class="select-none flex items-center justify-center">${emoji}</span>
        </div>
      </div>
    `,
    iconSize: [diameter, diameter],
    iconAnchor: [diameter / 2, diameter / 2],
    popupAnchor: [0, -diameter / 2],
  });
};

export default function MapComponent({
  layers,
  allLayers = [],
  activeTileProvider,
  onFeatureClick,
  selectedFeature,
  fitBoundsTrigger,
  searchQuery,
  colorFilter,
  userCoordsTrigger,
  selectedLayerId = "",
  onUpdateLayerStyle,
  isRtl = false,
}: MapComponentProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);
  const tileLayerRef = useRef<L.TileLayer | null>(null);
  const geojsonLayersMapRef = useRef<Map<string, L.FeatureGroup>>(new Map());
  const highlightLayerRef = useRef<L.Layer | null>(null);
  const renderedStateRef = useRef<Map<string, { dataRef: any; visible: boolean }>>(new Map());
  const lastLayerSyncStyleKeys = useRef<Map<string, string>>(new Map());

  // Interactive drawing states
  const [activeDrawMode, setActiveDrawMode] = useState<"none" | "point" | "line" | "polygon">("none");
  const [tempPoints, setTempPoints] = useState<L.LatLng[]>([]);
  const [tempMousePos, setTempMousePos] = useState<L.LatLng | null>(null);
  const [showSaveModal, setShowSaveModal] = useState(false);
  const [saveName, setSaveName] = useState("");
  const [saveCategory, setSaveCategory] = useState<"doctor" | "shop" | "other">("other");
  const [saveDesc, setSaveDesc] = useState("");
  const [savePhone, setSavePhone] = useState("");
  const [saveHours, setSaveHours] = useState("");
  const [chosenLayerId, setChosenLayerId] = useState("");

  useEffect(() => {
    if (selectedLayerId) {
      setChosenLayerId(selectedLayerId);
    } else if (layers.length > 0) {
      setChosenLayerId(layers[0].id);
    }
  }, [selectedLayerId, layers]);

  // Debounced search query for extremely fast interaction updates
  const [debouncedSearchQuery, setDebouncedSearchQuery] = useState(searchQuery);

  const [visibleBounds, setVisibleBounds] = useState<L.LatLngBounds | null>(null);
  const [currentZoom, setCurrentZoom] = useState<number>(3);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearchQuery(searchQuery);
    }, 220);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  // Unified list of unique layers to prevent any duplicate key/rendering issues across parent layers & subframes
  const uniqueLayers = Array.from(
    new Map([...allLayers, ...layers].map((ly) => [ly.id, ly])).values()
  );

  // Cleanup drawing context entirely
  const cleanupDrawing = () => {
    setActiveDrawMode("none");
    setTempPoints([]);
    setTempMousePos(null);
    setShowSaveModal(false);
    setSaveName("");
    setSaveCategory("other");
    setSaveDesc("");
    setSavePhone("");
    setSaveHours("");
  };

  // 1.05 Map drawing click & mousemove action registers
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map || activeDrawMode === "none") return;

    const mapContainer = containerRef.current;
    if (mapContainer) {
      mapContainer.style.cursor = "crosshair";
    }

    const clickHandler = (e: L.LeafletMouseEvent) => {
      const latlng = e.latlng;
      if (activeDrawMode === "point") {
        setTempPoints([latlng]);
        setShowSaveModal(true);
      } else {
        setTempPoints((prev) => [...prev, latlng]);
      }
    };

    const mouseMoveHandler = (e: L.LeafletMouseEvent) => {
      setTempMousePos(e.latlng);
    };

    map.on("click", clickHandler);
    map.on("mousemove", mouseMoveHandler);

    return () => {
      map.off("click", clickHandler);
      map.off("mousemove", mouseMoveHandler);
      if (mapContainer) {
        mapContainer.style.cursor = "";
      }
    };
  }, [activeDrawMode]);

  // 1.1 Visual guide of dynamic drawn lines/polygons
  const tempDrawLayersRef = useRef<L.Layer[]>([]);
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map) return;

    // Clear prev visual guide layers
    tempDrawLayersRef.current.forEach((lay) => {
      try { map.removeLayer(lay); } catch (e) { console.warn(e); }
    });
    tempDrawLayersRef.current = [];

    if (activeDrawMode === "none" || tempPoints.length === 0) return;

    const addedLayers: L.Layer[] = [];

    // Draw vertex pins
    tempPoints.forEach((pt) => {
      const circ = L.circleMarker(pt, {
        radius: 6,
        color: "#ffffff",
        weight: 2,
        fillColor: "#0ea5e9",
        fillOpacity: 1,
      }).addTo(map);
      addedLayers.push(circ);
    });

    // Draw lines & polylines
    if (activeDrawMode === "line") {
      const pts = [...tempPoints];
      if (tempMousePos) {
        pts.push(tempMousePos);
      }
      if (pts.length >= 2) {
        const line = L.polyline(pts, {
          color: "#0284c7",
          weight: 3.5,
          dashArray: "6, 6",
        }).addTo(map);
        addedLayers.push(line);
      }
    } else if (activeDrawMode === "polygon") {
      const pts = [...tempPoints];
      if (tempMousePos) {
        pts.push(tempMousePos);
      }
      if (pts.length >= 2) {
        const poly = L.polygon(pts, {
          color: "#0ea5e9",
          weight: 3.5,
          dashArray: "6, 6",
          fillColor: "#38bdf8",
          fillOpacity: 0.2,
        }).addTo(map);
        addedLayers.push(poly);
      }
    }

    tempDrawLayersRef.current = addedLayers;

    return () => {
      addedLayers.forEach((lay) => {
        try { map.removeLayer(lay); } catch (e) { console.warn(e); }
      });
    };
  }, [tempPoints, tempMousePos, activeDrawMode]);

  // Handle saving drawing to Firestore in real-time
  const handleSaveDrawing = async () => {
    const combinedLayers = uniqueLayers;
    const targetLayer = combinedLayers.find((l) => l.id === chosenLayerId);
    if (!targetLayer) {
      alert(isRtl ? "الرجاء اختيار طبقة صالحة للرسم عليها!" : "Please select a valid target layer!");
      return;
    }

    let geometry: any = null;
    if (activeDrawMode === "point") {
      if (tempPoints.length === 0) return;
      geometry = {
        type: "Point",
        coordinates: [tempPoints[0].lng, tempPoints[0].lat],
      };
    } else if (activeDrawMode === "line") {
      if (tempPoints.length < 2) {
        alert(isRtl ? "يجب وضع نقطتين على الأقل لرسم مسار" : "A line requires at least 2 coordinates");
        return;
      }
      geometry = {
        type: "LineString",
        coordinates: tempPoints.map((p) => [p.lng, p.lat]),
      };
    } else if (activeDrawMode === "polygon") {
      if (tempPoints.length < 3) {
        alert(isRtl ? "تتطلب المنطقة 3 نقاط على الأقل لتشكيل حيز مغلق" : "A polygon requires at least 3 coordinates");
        return;
      }
      const coords = tempPoints.map((p) => [p.lng, p.lat]);
      coords.push([tempPoints[0].lng, tempPoints[0].lat]); // close polygon ring
      geometry = {
        type: "Polygon",
        coordinates: [coords],
      };
    }

    if (!geometry) return;

    const propertiesObj: any = {
      "الاسم": saveName.trim() || (isRtl ? "رسم مخصص جديد" : "New custom drawing"),
      "النوع": saveCategory === "doctor" ? "طبيب" : saveCategory === "shop" ? "متجر" : (isRtl ? "معلم مخصص" : "Custom Feature"),
      "الوصف": saveDesc.trim() || "",
    };

    if (savePhone.trim()) {
      propertiesObj["رقم الهاتف"] = savePhone.trim();
    }
    if (saveHours.trim()) {
      propertiesObj["ساعات العمل"] = saveHours.trim();
    }

    const newFeature = {
      type: "Feature" as const,
      geometry,
      properties: propertiesObj,
      id: `custom-feat-${Date.now()}`,
    };

    const updatedLayerData = {
      ...targetLayer.data,
      features: [...targetLayer.data.features, newFeature],
    };

    try {
      if (onUpdateLayerStyle) {
        await onUpdateLayerStyle(targetLayer.id, {
          data: updatedLayerData,
          visible: true,
        });
      }
    } catch (e) {
      console.error("Error setting layer data:", e);
    }

    cleanupDrawing();
  };

  // 1. Initialize Map
  useEffect(() => {
    if (!containerRef.current || mapInstanceRef.current) return;

    // Standard Leaflet Initialization
    const map = L.map(containerRef.current, {
      zoomControl: false, // We will put custom controls or utilize default Leaflet but styled nicely
      attributionControl: true,
      center: [24.0, 35.0], // Centered roughly in the MENA/world center for instant readability
      zoom: 3,
      minZoom: 2,
      maxZoom: 18,
      maxBounds: [[-85, -180], [85, 180]],
      maxBoundsViscosity: 1.0,
      preferCanvas: true,
    });

    // Add standard Zoom Control but positioned to top-right
    L.control.zoom({ position: "topright" }).addTo(map);

    mapInstanceRef.current = map;

    // Setup base map layer
    const baseTile = L.tileLayer(activeTileProvider.url, {
      attribution: activeTileProvider.attribution,
      maxZoom: 19,
      noWrap: true,
      bounds: [[-85, -180], [85, 180]],
    }).addTo(map);
    tileLayerRef.current = baseTile;

    // Invalidate size once immediately to prevent gray tiles on cold start
    setTimeout(() => {
      if (mapInstanceRef.current) {
        mapInstanceRef.current.invalidateSize();
        setVisibleBounds(mapInstanceRef.current.getBounds());
        setCurrentZoom(mapInstanceRef.current.getZoom());
      }
    }, 200);

    const updateMapState = () => {
      if (mapInstanceRef.current) {
        setVisibleBounds(mapInstanceRef.current.getBounds());
        setCurrentZoom(mapInstanceRef.current.getZoom());
      }
    };

    map.on("moveend", updateMapState);
    map.on("zoomend", updateMapState);

    return () => {
      if (mapInstanceRef.current) {
        mapInstanceRef.current.off("moveend", updateMapState);
        mapInstanceRef.current.off("zoomend", updateMapState);
        mapInstanceRef.current.remove();
        mapInstanceRef.current = null;
      }
    };
  }, []);

  // 2. Refresh Tile Provider when it changes
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map) return;

    if (tileLayerRef.current) {
      map.removeLayer(tileLayerRef.current);
    }

    const newTile = L.tileLayer(activeTileProvider.url, {
      attribution: activeTileProvider.attribution,
      maxZoom: 19,
      noWrap: true,
      bounds: [[-85, -180], [85, 180]],
    }).addTo(map);
    tileLayerRef.current = newTile;

    // Bring GeoJSON layers to front so they are not underneath tiles if tile server restarts
    geojsonLayersMapRef.current.forEach((leafletGroup) => {
      leafletGroup.bringToFront();
    });
  }, [activeTileProvider]);

  // Helper to determine feature style & visibility dynamically
  const getFeatureStyleAndVisibility = (
    feature: any,
    layer: MapLayer,
    queryLower: string,
    bounds: L.LatLngBounds | null,
    zoom: number
  ) => {
    // 1. Viewport boundary culling - only applied to large datasets to avoid race conditions and offscreen sync bugs
    const isLarge = getFeatureCount(layer) > 2000;
    const inBounds = isLarge ? isFeatureInBounds(feature, bounds) : true;

    const category = getFeatureCategory(feature);
    const passesFilter = colorFilter === "all" || category === colorFilter;

    if (!passesFilter || !inBounds) {
      return {
        visible: false,
        style: {
          stroke: false,
          fill: false,
          opacity: 0,
          fillOpacity: 0,
          interactive: false,
        },
        radius: 0,
        matchesSearch: false,
      };
    }

    const matchesSearch = getFeatureMatchesSearch(feature, layer, queryLower);

    let featureColor = layer.color;
    let featureBorder = layer.borderColor;

    if (category === "doctor") {
      featureColor = "#10b981"; // Doctor Green
      featureBorder = "#064e3b";
    } else if (category === "shop") {
      featureColor = "#f97316"; // Shop Orange
      featureBorder = "#7c2d12";
    }

    // 2. Responsive level-of-detail: scale markers down at zoom out to make it feel super light
    let radius = layer.radius || 10;
    if (zoom < 4) {
      radius = Math.max(radius - 3.5, 3.5);
    } else if (zoom < 6) {
      radius = Math.max(radius - 1.5, 5);
    }

    if (matchesSearch) radius += 5;

    return {
      visible: true,
      style: {
        stroke: true,
        fill: true,
        fillColor: featureColor,
        fillOpacity: matchesSearch ? 0.95 : layer.fillOpacity,
        color: matchesSearch ? "#ef4444" : featureBorder,
        weight: matchesSearch ? layer.weight + 3 : (zoom < 5 ? Math.max(layer.weight - 1.0, 1.0) : layer.weight),
        opacity: layer.opacity,
        interactive: true,
      },
      radius,
      matchesSearch,
    };
  };

  const triggerSingleFeatureStyle = (leafletLayer: any, feature: any, layer: MapLayer) => {
    const queryLower = debouncedSearchQuery.toLowerCase();
    const { style, radius } = getFeatureStyleAndVisibility(feature, layer, queryLower, visibleBounds, currentZoom);
    leafletLayer.setStyle(style);
    if (typeof leafletLayer.setRadius === "function") {
      leafletLayer.setRadius(radius);
    }
  };

  // 3. Render and Update Layers
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map) return;

    const layersMap = geojsonLayersMapRef.current;
    const currentState = renderedStateRef.current;

    // Remove obsolete layers
    layersMap.forEach((leafletGroup, layerId) => {
      const parentLayer = layers.find((l) => l.id === layerId);
      if (!parentLayer || !parentLayer.visible) {
        map.removeLayer(leafletGroup);
        layersMap.delete(layerId);
        currentState.delete(layerId);
      }
    });

    // Create or update visible layers
    layers.forEach((layer) => {
      if (!layer.visible) {
        // Double check removal
        const exLayer = layersMap.get(layer.id);
        if (exLayer) {
          map.removeLayer(exLayer);
          layersMap.delete(layer.id);
          currentState.delete(layer.id);
        }
        return;
      }

      const previous = currentState.get(layer.id);
      const exists = layersMap.has(layer.id);
      const needsRebuild = !exists || !previous || previous.dataRef !== layer.data || !previous.visible;

      if (needsRebuild) {
        lastLayerSyncStyleKeys.current.delete(layer.id);
        const exLayer = layersMap.get(layer.id);
        if (exLayer) {
          map.removeLayer(exLayer);
          layersMap.delete(layer.id);
        }

        try {
          const isLargeDataset = getFeatureCount(layer) > 2000;

          const pointToLayer = (feature: any, latlng: L.LatLng) => {
            const queryLower = debouncedSearchQuery.toLowerCase();
            if (isLargeDataset) {
              const { style, radius } = getFeatureStyleAndVisibility(feature, layer, queryLower, visibleBounds, currentZoom);
              return L.circleMarker(latlng, {
                radius: radius,
                ...style,
              });
            } else {
              const icon = getMarkerIcon(feature, layer, false, false);
              return L.marker(latlng, {
                icon: icon,
                opacity: layer.opacity,
              });
            }
          };

          const onEachFeature = (feature: any, leafletLayer: L.Layer) => {
            leafletLayer.on({
              mouseover: (e) => {
                const el = e.target;
                if (el.options.interactive === false || el.options.opacity === 0) return;
                
                if (!isLargeDataset && el.setIcon && typeof el.setIcon === "function") {
                  el.setIcon(getMarkerIcon(feature, layer, false, true));
                } else if (typeof el.setStyle === "function") {
                  el.setStyle({
                    fillOpacity: Math.min((el.options.fillOpacity || 0.6) + 0.25, 1.0),
                    weight: (el.options.weight || 2) + 1.5,
                  });
                }

                // Lazily show tooltip if showLabels is active
                if (layer.showLabels) {
                  const label = getFeatureLabel(feature, layer.labelField);
                  if (label && typeof el.bindTooltip === "function") {
                    el.bindTooltip(label, {
                      permanent: false,
                      direction: "top",
                      className: "border-none px-2 py-1 text-xs font-sans rounded shadow bg-slate-900 border border-slate-750 text-white font-medium",
                    }).openTooltip();
                  }
                }
              },
              mouseout: (e) => {
                const el = e.target;
                if (el.options.interactive === false || el.options.opacity === 0) return;
                
                if (!isLargeDataset && el.setIcon && typeof el.setIcon === "function") {
                  el.setIcon(getMarkerIcon(feature, layer, false, false));
                } else {
                  triggerSingleFeatureStyle(el, feature, layer);
                }

                // Clean up and unbind tooltip lazily
                if (typeof el.unbindTooltip === "function") {
                  el.unbindTooltip();
                }
              },
              click: (e) => {
                // Stop click propagation
                L.DomEvent.stopPropagation(e);

                // Compute geometric metadata and dispatch back to container
                const geomType = feature.geometry ? feature.geometry.type : "Unknown";
                const coordinates = feature.geometry ? feature.geometry.coordinates : null;

                onFeatureClick({
                  layerId: layer.id,
                  layerName: layer.name,
                  layerNameAr: layer.nameAr,
                  properties: feature.properties || {},
                  geometryType: geomType,
                  coordinates: coordinates,
                });
              },
            });
          };

          const leafletGeoJson = L.geoJSON(layer.data, {
            pointToLayer: pointToLayer,
            onEachFeature: onEachFeature,
          });

          leafletGeoJson.addTo(map);
          layersMap.set(layer.id, leafletGeoJson);
          currentState.set(layer.id, { dataRef: layer.data, visible: layer.visible });
        } catch (err) {
          console.error(`Error loading GeoJSON layer ${layer.name}:`, err);
        }
      }
    });
  }, [layers]);

  // 3.5 Dynamic Style & Filter Synchronization
  useEffect(() => {
    const layersMap = geojsonLayersMapRef.current;
    const lastSyncKeys = lastLayerSyncStyleKeys.current;
    const queryLower = debouncedSearchQuery.toLowerCase();
    const boundsStr = visibleBounds ? visibleBounds.toBBoxString() : "";

    layers.forEach((layer) => {
      const leafletGeoJson = layersMap.get(layer.id);
      if (!leafletGeoJson || !layer.visible) return;

      const styleKey = `${layer.id}_${layer.color}_${layer.radius}_${layer.borderColor}_${layer.opacity}_${layer.weight}_${layer.fillOpacity}_${layer.showLabels}_${queryLower}_${colorFilter}_${boundsStr}_${currentZoom}`;
      if (lastSyncKeys.get(layer.id) === styleKey) {
        return; // SKIP loop completely for unchanged layers!
      }
      lastSyncKeys.set(layer.id, styleKey);

      const isLargeDataset = getFeatureCount(layer) > 2000;

      leafletGeoJson.eachLayer((childLayer: any) => {
        const feature = childLayer.feature;
        if (!feature) return;

        const { visible, style, radius, matchesSearch } = getFeatureStyleAndVisibility(feature, layer, queryLower, visibleBounds, currentZoom);

        // Calculate a unique signature to see if we actually need to change child layer settings
        const childStyleKey = `${visible}_${style.fillColor || ""}_${style.fillOpacity ?? ""}_${style.color || ""}_${style.weight ?? ""}_${style.opacity ?? ""}_${radius}_${matchesSearch}_${layer.showLabels}`;
        if (childLayer._prevStyleKey === childStyleKey) {
          return; // Skip rewriting to DOM to achieve extremely fast lightweight renders
        }
        childLayer._prevStyleKey = childStyleKey;

        if (typeof childLayer.setStyle === "function") {
          childLayer.setStyle(style);
        }

        if (typeof childLayer.setRadius === "function") {
          childLayer.setRadius(radius);
        }

        // Synchronize display style and icons for point markers
        if (childLayer.setIcon && typeof childLayer.setIcon === "function") {
          const markerElement = childLayer.getElement?.();
          if (markerElement) {
            if (!visible) {
              markerElement.style.display = "none";
              markerElement.style.pointerEvents = "none";
            } else {
              markerElement.style.display = "";
              markerElement.style.pointerEvents = "auto";
            }
          }
          if (visible && !isLargeDataset) {
            childLayer.setIcon(getMarkerIcon(feature, layer, matchesSearch, false));
          }
        }
      });
    });
  }, [layers, debouncedSearchQuery, colorFilter, visibleBounds, currentZoom]);

  // 4. Handle Selected Feature Highlighting
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map) return;

    // Clear old highlight elements
    if (highlightLayerRef.current) {
      map.removeLayer(highlightLayerRef.current);
      highlightLayerRef.current = null;
    }

    if (!selectedFeature) return;

    const { coordinates, geometryType } = selectedFeature;
    if (!coordinates) return;

    try {
      // Draw standard glowing overlay on top of selected coordinate to make navigation flawless
      const highlightStyle = {
        color: "#10b981", // Emerald highlight line
        weight: 5,
        opacity: 0.9,
        fillColor: "#34d399",
        fillOpacity: 0.4,
        radius: 14, // slightly larger for point highlights
      };

      let newHighlight: L.Layer | null = null;

      if (geometryType === "Point") {
        const latlng = L.latLng(coordinates[1], coordinates[0]);
        newHighlight = L.circleMarker(latlng, highlightStyle);
      } else if (geometryType === "LineString" || geometryType === "MultiLineString") {
        // Swap lat-long representation recursively, or use geojson helper directly
        const tempGeoJson: any = {
          type: "Feature",
          geometry: {
            type: geometryType,
            coordinates: coordinates,
          },
          properties: {},
        };
        newHighlight = L.geoJSON(tempGeoJson, {
          style: () => highlightStyle,
        });
      } else if (geometryType === "Polygon" || geometryType === "MultiPolygon") {
        const tempGeoJson: any = {
          type: "Feature",
          geometry: {
            type: geometryType,
            coordinates: coordinates,
          },
          properties: {},
        };
        newHighlight = L.geoJSON(tempGeoJson, {
          style: () => highlightStyle,
        });
      }

      if (newHighlight) {
        newHighlight.addTo(map);
        highlightLayerRef.current = newHighlight;
      }
    } catch (e) {
      console.warn("Could not render highlight element:", e);
    }
  }, [selectedFeature]);

  // 5. Fit bounds trigger handler
  useEffect(() => {
    if (!fitBoundsTrigger) return;
    const map = mapInstanceRef.current;
    if (!map) return;

    const leafletGroup = geojsonLayersMapRef.current.get(fitBoundsTrigger.layerId);
    if (leafletGroup) {
      try {
        const bounds = leafletGroup.getBounds();
        if (bounds.isValid()) {
          map.fitBounds(bounds, {
            padding: [50, 50],
            maxZoom: 15,
            animate: true,
            duration: 0.8,
          });
        }
      } catch (err) {
        console.warn("Could not fit bounds of layer:", err);
      }
    }
  }, [fitBoundsTrigger]);

  // 5.5. Pan map to coordinates on user location detection
  useEffect(() => {
    if (!userCoordsTrigger) return;
    const map = mapInstanceRef.current;
    if (!map) return;
    try {
      map.setView([userCoordsTrigger.lat, userCoordsTrigger.lng], 5, {
        animate: true,
        duration: 1.2,
      });
    } catch (e) {
      console.warn("Could not set view to GPS/country coords:", e);
    }
  }, [userCoordsTrigger]);



  // Map Resize invalidation listener whenever dimensions change
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map) return;

    const observer = new ResizeObserver(() => {
      map.invalidateSize();
    });

    if (containerRef.current) {
      observer.observe(containerRef.current);
    }

    return () => {
      observer.disconnect();
    };
  }, []);

  return (
    <div className="relative w-full h-full min-h-0 flex-1">
      {/* Actual Map Container map elements */}
      <div
        id="world-map-canvas"
        ref={containerRef}
        className="w-full h-full rounded-2xl border border-slate-200/80 shadow-md overflow-hidden bg-slate-50"
      />

      {/* Floating Drawing Toolbar overlay */}
      <div className="absolute top-4 left-1/2 -translate-x-1/2 z-[500] max-w-[95%]">
        {activeDrawMode === "none" ? (
          <div className="flex items-center gap-1.5 bg-white/95 backdrop-filter backdrop-blur-md px-3 py-2 rounded-full shadow-lg border border-slate-200/60 font-sans text-xs shrink-0 max-w-full">
            <span className="text-slate-500 font-bold hidden sm:inline">{isRtl ? "رسم مباشر ومزامنة ✏️ | الطبقة:" : "Map Draw & Sync ✏️ | Target:"}</span>
            <select
              value={chosenLayerId}
              onChange={(e) => setChosenLayerId(e.target.value)}
              className="border-none bg-transparent hover:bg-slate-100 px-2 py-1 rounded focus:outline-none focus:ring-0 text-slate-800 font-bold cursor-pointer max-w-[150px] truncate"
            >
              {uniqueLayers.map((ly) => (
                <option key={ly.id} value={ly.id}>
                  {isRtl ? ly.nameAr : ly.name}
                </option>
              ))}
            </select>
            <div className="w-[1px] h-4 bg-slate-200 mx-1 shrink-0" />
            <button
              onClick={() => setActiveDrawMode("point")}
              className="p-1.5 bg-sky-50 hover:bg-sky-100 text-sky-600 rounded-full transition-all flex items-center justify-center shrink-0 shadow-sm border border-sky-100 cursor-pointer"
              title={isRtl ? "إضافة نقطة / موقع 📍" : "Add Location/Point 📍"}
            >
              <MapPin className="w-4 h-4" />
            </button>
            <button
              onClick={() => {
                setActiveDrawMode("line");
                setTempPoints([]);
              }}
              className="p-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-600 rounded-full transition-all flex items-center justify-center shrink-0 shadow-sm border border-emerald-100 cursor-pointer text-xs font-bold font-mono"
              title={isRtl ? "رسم مسار / خط 📏" : "Draw Path/Line 📏"}
            >
              📏
            </button>
            <button
              onClick={() => {
                setActiveDrawMode("polygon");
                setTempPoints([]);
              }}
              className="p-1.5 bg-violet-50 hover:bg-violet-100 text-violet-600 rounded-full transition-all flex items-center justify-center shrink-0 shadow-sm border border-violet-100 cursor-pointer text-sm font-bold font-mono"
              title={isRtl ? "رسم منطقة / نطاق ⬡" : "Draw Area/Polygon ⬡"}
            >
              ⬡
            </button>
          </div>
        ) : (
          <div className="flex flex-col sm:flex-row items-center gap-3 bg-slate-900/95 backdrop-filter backdrop-blur-md border border-slate-950 text-white px-4 py-2.5 rounded-2xl shadow-xl font-sans text-xs shrink-0 max-w-full animate-fadeIn">
            <div className="flex items-center gap-2 font-medium shrink-0">
              <span className="w-2.5 h-2.5 rounded-full bg-sky-400 animate-pulse shrink-0" />
              <span className="text-slate-200 font-semibold">
                {activeDrawMode === "point" 
                  ? (isRtl ? "📍 انقر على الخريطة مباشرة لتثبيت النقطة وحفظ المعلم" : "📍 Click map directly to place and save point")
                  : activeDrawMode === "line"
                    ? (isRtl ? `📏 انقر لوضع نقاط المسار المترابطة (${tempPoints.length} موضوعة)` : `📏 Click to set path corners (${tempPoints.length} points)`)
                    : (isRtl ? `⬡ انقر لرسم زوايا المنطقة المقفلة (${tempPoints.length} زوايا)` : `⬡ Click to set area vertices (${tempPoints.length} points)`)
                }
              </span>
            </div>
            <div className="flex items-center gap-2 shrink-0 ml-auto sm:ml-2">
              {activeDrawMode !== "point" && tempPoints.length >= (activeDrawMode === "line" ? 2 : 3) && (
                <button
                  onClick={() => setShowSaveModal(true)}
                  className="bg-emerald-500 hover:bg-emerald-600 text-white font-bold px-3 py-1 rounded-lg shadow-md transition-all flex items-center gap-1 cursor-pointer active:scale-95"
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>{isRtl ? "إنهاء وحفظ المعلم" : "Save Drawing"}</span>
                </button>
              )}
              <button
                onClick={cleanupDrawing}
                className="bg-slate-700 hover:bg-slate-800 text-slate-200 font-bold px-2.5 py-1 rounded-lg transition-all flex items-center gap-1 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
                <span>{isRtl ? "إلغاء" : "Cancel"}</span>
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Save Property Details Dialog Modal */}
      {showSaveModal && (
        <div className="absolute inset-0 bg-slate-900/60 backdrop-filter backdrop-blur-sm flex items-center justify-center z-[1100] p-4 font-sans animate-fadeIn">
          <div className="bg-white border border-slate-200 text-slate-800 rounded-2xl shadow-2xl max-w-md w-full overflow-hidden flex flex-col max-h-[90%] animate-scaleIn">
            {/* Title block */}
            <div className="px-5 py-4 bg-slate-50 border-b border-slate-100 flex items-center justify-between shrink-0">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-sky-500" />
                <h3 className="font-bold text-slate-800 text-xs">
                  {isRtl ? "حفظ وتوثيق المعلم الجديد على الخريطة ☁" : "Document & Sync New Feature ☁"}
                </h3>
              </div>
              <button 
                onClick={() => setShowSaveModal(false)}
                className="p-1 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-lg transition-all"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Inputs body */}
            <div className="p-5 flex-1 overflow-y-auto space-y-4 text-xs">
              <div className="space-y-1.5">
                <label className="font-bold text-slate-700 block">
                  {isRtl ? "اسم المعلم الجغرافي:" : "Feature Name:"} <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder={isRtl ? "مثال: صيدلية الأمل، عيادة الحيوان الأليف..." : "Example: Hope Pharmacy, Paw Clinic..."}
                  value={saveName}
                  onChange={(e) => setSaveName(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-sky-500 focus:bg-white text-xs font-semibold transition-all shadow-inner"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="font-bold text-slate-700 block">
                    {isRtl ? "التصنيف والنوع:" : "Category:"}
                  </label>
                  <select
                    value={saveCategory}
                    onChange={(e: any) => setSaveCategory(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-sky-500 focus:bg-white text-xs font-semibold transition-all cursor-pointer"
                  >
                    <option value="other">{isRtl ? "أخرى / معلم عام 📍" : "Other / General 📍"}</option>
                    <option value="doctor">{isRtl ? "عيادة / دكتور طبيب 🩺" : "Clinic / Vet 🩺"}</option>
                    <option value="shop">{isRtl ? "متجر / محل حيوانات 🛍️" : "Pet shop / Store 🛍️"}</option>
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="font-bold text-slate-700 block">
                    {isRtl ? "الطبقة المستهدفة للحفظ:" : "Save into Layer:"}
                  </label>
                  <select
                    value={chosenLayerId}
                    onChange={(e) => setChosenLayerId(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-sky-500 focus:bg-white text-xs font-semibold transition-all cursor-pointer"
                  >
                     {uniqueLayers.map((ly) => (
                      <option key={ly.id} value={ly.id}>
                        {isRtl ? ly.nameAr : ly.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="font-bold text-slate-700 block">
                    {isRtl ? "رقم الهاتف (اختياري):" : "Phone Number (Optional):"}
                  </label>
                  <input
                    type="tel"
                    placeholder="05xxxxxxx"
                    value={savePhone}
                    onChange={(e) => setSavePhone(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-sky-500 focus:bg-white text-xs font-semibold transition-all"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="font-bold text-slate-700 block">
                    {isRtl ? "ساعات العمل (اختياري):" : "Working Hours (Optional):"}
                  </label>
                  <input
                    type="text"
                    placeholder="9:00 AM - 10:00 PM"
                    value={saveHours}
                    onChange={(e) => setSaveHours(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-sky-500 focus:bg-white text-xs font-semibold transition-all"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="font-bold text-slate-700 block">
                  {isRtl ? "الوصف وتفاصيل إضافية:" : "Description / Details:"}
                </label>
                <textarea
                  rows={3}
                  placeholder={isRtl ? "أضف تفاصيل إضافية، الخدمات المقدمة، أو أي تعليق مفيد للمستخدمين الآخرين..." : "Add details such as services provided, comments or other helpful updates..."}
                  value={saveDesc}
                  onChange={(e) => setSaveDesc(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-sky-500 focus:bg-white text-xs font-semibold resize-none transition-all"
                />
              </div>
            </div>

            {/* Actions footer */}
            <div className="px-5 py-4 bg-slate-50 border-t border-slate-100 flex items-center justify-end gap-2.5 shrink-0">
              <button
                type="button"
                onClick={() => setShowSaveModal(false)}
                className="px-4 py-2 text-slate-600 hover:bg-slate-200 hover:text-slate-800 font-bold text-xs rounded-xl transition-all"
              >
                {isRtl ? "إلغاء" : "Cancel"}
              </button>
              <button
                type="button"
                onClick={handleSaveDrawing}
                disabled={!saveName.trim() || !chosenLayerId}
                className="bg-slate-900 border border-slate-950 text-white hover:bg-slate-850 active:scale-95 disabled:opacity-50 disabled:pointer-events-none font-bold text-xs py-2 px-4 rounded-xl shadow-md transition-all flex items-center gap-1.5 cursor-pointer border border-slate-800"
              >
                <span>{isRtl ? "حفظ ومزامنة للجميع ☁️" : "Save & Sync Data ☁️"}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Floating Instructions for non-tech users */}
      <div className="absolute bottom-3 left-3 bg-white/90 backdrop-filter backdrop-blur-md px-3 py-1.5 rounded-lg border border-slate-200 shadow-sm text-[11px] text-slate-500 font-sans flex items-center gap-1.5 z-[500] pointer-events-none select-none">
        <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
        <span>{isRtl ? "انقر على أي معلم بالخريطة للتفتيش وقراءة البيانات تفصيلياً" : "Click any feature on the map to inspect properties in-depth"}</span>
      </div>
    </div>
  );
}
