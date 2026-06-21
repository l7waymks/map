import React, { useState } from "react";
import { Info, MapPin, Layers, X, Copy, Check, Search, ExternalLink } from "lucide-react";
import { SelectedFeatureInfo } from "../types";

interface FeaturePropertiesInspectorProps {
  feature: SelectedFeatureInfo | null;
  onClose: () => void;
  isRtl: boolean;
}

export default function FeaturePropertiesInspector({
  feature,
  onClose,
  isRtl,
}: FeaturePropertiesInspectorProps) {
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");

  if (!feature) return null;

  const { layerName, layerNameAr, properties, geometryType, coordinates } = feature;

  // Format single coordinate pair for point, or general count for other geometries
  const formatCoordinates = () => {
    if (!coordinates) return "N/A";
    if (geometryType === "Point") {
      const lon = coordinates[0].toFixed(5);
      const lat = coordinates[1].toFixed(5);
      return `Long: ${lon}, Lat: ${lat}`;
    }
    // Deep array coordinates length check for lines / polygons
    const count = Array.isArray(coordinates[0]) ? coordinates[0].length : coordinates.length;
    return isRtl ? `${count} نقطة إحداثية` : `${count} vertices`;
  };

  const keys = Object.keys(properties).filter((k) =>
    k.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const copyToClipboard = (text: string, key: string) => {
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 1500);
  };

  const isLink = (val: any) => {
    if (typeof val !== "string") return false;
    return val.startsWith("http://") || val.startsWith("https://");
  };

  // Get Feature category based on properties
  const getFeatureCategoryFromProps = (props: any): "doctor" | "shop" | "other" => {
    if (!props) return "other";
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

    if (isDoctor) return "doctor";

    const isShop = 
      valueStr.includes("متجر") || 
      valueStr.includes("محل") || 
      valueStr.includes("مستلزمات") || 
      valueStr.includes("shop") || 
      valueStr.includes("store") || 
      valueStr.includes("market") || 
      valueStr.includes("pet ");

    if (isShop) return "shop";

    return "other";
  };

  // Get Feature primary name
  const getFeaturePrimaryName = () => {
    const keysToTry = [
      "الاسم (عربي)",
      "المعلم (عربي)",
      "الإقليم",
      "الاسم",
      "name_ar",
      "name",
      "label",
      "title",
      "Name (EN)"
    ];
    for (const key of keysToTry) {
      if (properties[key] !== undefined && String(properties[key]).trim() !== "") {
        return String(properties[key]);
      }
    }
    return isRtl ? "معلم جغرافي محدّد" : "Selected Map Feature";
  };

  return (
    <div className="flex flex-col h-full bg-slate-900 text-white rounded-2xl shadow-xl overflow-hidden font-sans border border-slate-800">
      
      {/* Drawer Header context */}
      <div className="p-4 bg-slate-950 border-b border-slate-800 flex items-center justify-between">
        <div className="flex items-center gap-2">
          {(() => {
            const category = getFeatureCategoryFromProps(properties);
            const emoji = category === "doctor" ? "🩺" : category === "shop" ? "🛍️" : "📍";
            const bgClass = category === "doctor" 
              ? "bg-emerald-500/15 border-emerald-500/20 text-emerald-400" 
              : category === "shop" 
                ? "bg-orange-500/15 border-orange-500/20 text-orange-400" 
                : "bg-blue-500/15 border-blue-500/20 text-blue-400";
            return (
              <div className={`w-8 h-8 rounded-lg border flex items-center justify-center text-lg select-none shrink-0 ${bgClass}`}>
                {emoji}
              </div>
            );
          })()}
          <div>
            <h3 className="font-semibold text-sm leading-tight max-w-[200px] truncate">
              {getFeaturePrimaryName()}
            </h3>
            <p className="text-[10px] text-slate-400 flex items-center gap-1 mt-0.5">
              <Layers className="w-3 h-3 text-slate-500" />
              <span>{isRtl ? layerNameAr : layerName}</span>
            </p>
          </div>
        </div>
        <button
          onClick={onClose}
          className="p-1 rounded-md text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Geometry metadata tags */}
      <div className="p-3 bg-slate-900 border-b border-slate-800/60 grid grid-cols-2 gap-2 text-[11px] leading-tight text-slate-300">
        <div className="bg-slate-950/40 p-2 rounded-lg border border-slate-800/40 flex flex-col gap-1">
          <span className="text-slate-500 font-medium">{isRtl ? "الهيكلية الجغرافية" : "Geometry"}</span>
          <span className="font-semibold text-sky-400">{geometryType}</span>
        </div>
        <div className="bg-slate-950/40 p-2 rounded-lg border border-slate-800/40 flex flex-col gap-1">
          <span className="text-slate-500 font-medium">{isRtl ? "الإحداثيات الجغرافية" : "Coordinates"}</span>
          <span className="font-mono text-[10px] text-slate-300 truncate" title={formatCoordinates()}>
            {formatCoordinates()}
          </span>
        </div>
      </div>

      {/* Properties list inspector with search */}
      <div className="p-3 bg-slate-950/20 border-b border-slate-800/50">
        <div className="relative">
          <Search className="absolute right-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-500" />
          <input
            type="text"
            placeholder={isRtl ? "البحث في جدول الخصائص والبيانات..." : "Search feature attributes..."}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full text-xs py-1.5 focus:outline-none pr-8 pl-3 bg-slate-900 border border-slate-800 rounded-lg text-slate-200 placeholder-slate-500 focus:border-sky-500/50"
          />
        </div>
      </div>

      {/* Body Properties mapping list */}
      <div className="flex-1 overflow-y-auto p-4 custom-scrollbar flex flex-col gap-3 bg-slate-950/10">
        {keys.length > 0 ? (
          keys.map((key) => {
            const rawVal = properties[key];
            const valueStr = typeof rawVal === "object" ? JSON.stringify(rawVal) : String(rawVal);
            const isUrl = isLink(rawVal);

            return (
              <div
                key={key}
                className="group flex flex-col gap-1 bg-slate-900/50 border border-slate-800/70 rounded-xl p-3 transition-colors hover:border-slate-800"
              >
                <div className="flex justify-between items-start gap-2">
                  <span className="text-[10px] uppercase font-semibold tracking-wider text-slate-500 select-none">
                    {key}
                  </span>
                  
                  {/* Copy property block */}
                  <button
                    onClick={() => copyToClipboard(valueStr, key)}
                    className="opacity-0 group-hover:opacity-100 p-1 text-slate-400 hover:text-white rounded hover:bg-slate-800 transition-all"
                    title={isRtl ? "نسخ القيمة" : "Copy value"}
                  >
                    {copiedKey === key ? (
                      <Check className="w-3 h-3 text-emerald-400" />
                    ) : (
                      <Copy className="w-3 h-3" />
                    )}
                  </button>
                </div>

                {isUrl ? (
                  <a
                    href={rawVal}
                    target="_blank"
                    referrerPolicy="no-referrer"
                    rel="noopener noreferrer"
                    className="text-xs text-sky-400 font-medium hover:underline flex items-center gap-1 truncate w-fit"
                  >
                    <span>{valueStr}</span>
                    <ExternalLink className="w-3 h-3 shrink-0" />
                  </a>
                ) : (
                  <span className="text-xs text-slate-200 font-sans leading-relaxed break-words whitespace-pre-wrap">
                    {valueStr}
                  </span>
                )}
              </div>
            );
          })
        ) : (
          <div className="flex flex-col items-center justify-center py-10 gap-2 text-center">
            <MapPin className="w-6 h-6 text-slate-700 animate-pulse" />
            <p className="text-xs text-slate-500 font-medium">
              {searchQuery
                ? (isRtl ? "لم يتم العثور على خصائص مطابقة" : "No fields matches query")
                : (isRtl ? "مجموعة البيانات فارغة لهذا المعلم" : "No properties available")}
            </p>
          </div>
        )}
      </div>

      {/* Footer statistics */}
      <div className="p-3 bg-slate-950 border-t border-slate-800/80 text-[10px] text-slate-500 text-center select-none font-mono">
        {keys.length} {isRtl ? "متغير متوفر للتعديل والنسخ" : "keys extracted"}
      </div>
    </div>
  );
}
