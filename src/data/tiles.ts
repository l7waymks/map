import { TileProvider } from "../types";

export const tileProviders: TileProvider[] = [
  {
    id: "light",
    name: "CartoDB Positron (Light)",
    nameAr: "الرمادي الأنيق (موصى به)",
    url: "https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png",
    attribution: "&copy; <a href='https://www.openstreetmap.org/copyright'>OpenStreetMap</a>, &copy; <a href='https://carto.com/attributions'>CARTO</a>"
  },
  {
    id: "dark",
    name: "CartoDB Dark Matter",
    nameAr: "الوضع الداكن المظلم",
    url: "https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png",
    attribution: "&copy; <a href='https://www.openstreetmap.org/copyright'>OpenStreetMap</a>, &copy; <a href='https://carto.com/attributions'>CARTO</a>"
  },
  {
    id: "osm",
    name: "OpenStreetMap Standard",
    nameAr: "خرائط الشوارع المفتوحة الكلاسيكية",
    url: "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",
    attribution: "&copy; <a href='https://www.openstreetmap.org/copyright'>OpenStreetMap</a> contributors"
  },
  {
    id: "topo",
    name: "OpenTopoMap",
    nameAr: "الخريطة التضاريسية",
    url: "https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png",
    attribution: "&copy; <a href='https://openstreetmap.org/copyright'>OpenStreetMap</a> contributors, &copy; <a href='http://viewfinderpanoramas.org'>SRTM</a>"
  }
];
