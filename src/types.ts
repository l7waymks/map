export interface GeoJSONProperty {
  [key: string]: any;
}

export interface GeoJSONFeature {
  type: "Feature";
  geometry: {
    type: string;
    coordinates: any;
  };
  properties: GeoJSONProperty | null;
  id?: string | number;
}

export interface GeoJSONDataset {
  type: "FeatureCollection";
  features: GeoJSONFeature[];
  properties?: any; // global properties
}

export interface MapLayer {
  id: string;
  name: string;
  nameAr: string;
  data: GeoJSONDataset;
  visible: boolean;
  color: string;       // Fill color for polygons / points
  borderColor: string; // Stroke color
  weight: number;      // Stroke width (px)
  opacity: number;     // Stroke opacity (0 - 1)
  fillOpacity: number; // Fill opacity (0 - 1)
  radius: number;      // CircleMarker radius for Points
  showLabels: boolean; // Toggle custom label rendering if possible
  labelField?: string; // The property key to use as label
  createdTime: number;
  lastUpdated?: number;
  isChunked?: boolean;
}

export interface SelectedFeatureInfo {
  layerId: string;
  layerName: string;
  layerNameAr: string;
  properties: GeoJSONProperty;
  geometryType: string;
  coordinates: any;
}

export type TileProviderId = "osm" | "satellite" | "dark" | "light" | "topo";

export interface TileProvider {
  id: TileProviderId;
  name: string;
  nameAr: string;
  url: string;
  attribution: string;
}
