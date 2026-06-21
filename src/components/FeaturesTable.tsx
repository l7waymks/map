import React, { useState, useMemo } from "react";
import { Table, Eye, ZoomIn, Download, Filter, Search, ChevronDown, ChevronUp, Pencil, Check, X } from "lucide-react";
import { MapLayer, SelectedFeatureInfo } from "../types";

interface FeaturesTableProps {
  layers: MapLayer[];
  selectedLayerId: string;
  setSelectedLayerId: (id: string) => void;
  onSelectFeature: (info: SelectedFeatureInfo) => void;
  onFitBounds: (layerId: string) => void;
  isRtl: boolean;
  colorFilter: string;
  onUpdateStyle?: (id: string, updates: Partial<MapLayer>) => void;
}

const categoryCache = new WeakMap<any, "doctor" | "shop" | "other" | null>();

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

export default function FeaturesTable({
  layers,
  selectedLayerId,
  setSelectedLayerId,
  onSelectFeature,
  onFitBounds,
  isRtl,
  colorFilter,
  onUpdateStyle,
}: FeaturesTableProps) {
  const [tableQueryInput, setTableQueryInput] = useState("");
  const [tableQuery, setTableQuery] = useState("");

  React.useEffect(() => {
    const timer = setTimeout(() => {
      setTableQuery(tableQueryInput);
    }, 220);
    return () => clearTimeout(timer);
  }, [tableQueryInput]);
  const [isOpen, setIsOpen] = useState(false); // Collapsed by default, can expand for high density overview
  const [isEditingName, setIsEditingName] = useState(false);
  const [editNameValue, setEditNameValue] = useState("");
  const [currentPage, setCurrentPage] = useState(1);

  // Reset page whenever filter constraints shift
  React.useEffect(() => {
    setCurrentPage(1);
  }, [selectedLayerId, tableQuery, colorFilter]);

  // Get selected layer entity
  const activeLayer = layers.find((l) => l.id === selectedLayerId);

  const handleSaveName = () => {
    if (activeLayer && onUpdateStyle && editNameValue.trim()) {
      onUpdateStyle(activeLayer.id, {
        name: editNameValue.trim(),
        nameAr: editNameValue.trim(),
      });
    }
    setIsEditingName(false);
  };

  // Auto-fill selected layer if empty but layers exist
  React.useEffect(() => {
    if (!selectedLayerId && layers.length > 0) {
      setSelectedLayerId(layers[0].id);
    }
  }, [layers, selectedLayerId]);

  // Dynamically extract columns from features inside selected layer
  const columns: string[] = useMemo(() => {
    if (!activeLayer) return [];
    const keysSet = new Set<string>();
    
    // Scan up to first 25 features to establish schema accurately
    activeLayer.data.features.slice(0, 25).forEach((feature) => {
      if (feature.properties) {
        Object.keys(feature.properties).forEach((k) => keysSet.add(k));
      }
    });

    // Bring best identifiers to front
    const keys = Array.from(keysSet);
    const primaryNameKey = keys.find(k => k.includes("الاسم") || k.includes("المعلم") || k === "name" || k === "label" || k === "title");
    
    if (primaryNameKey) {
      const idx = keys.indexOf(primaryNameKey);
      if (idx > -1) {
        keys.splice(idx, 1);
        keys.unshift(primaryNameKey); // put at front
      }
    }
    return keys.slice(0, 6); // Display max 6 columns dynamically to preserve desktop space
  }, [activeLayer]);

  // Filter features based on search query and color filter
  const filteredFeatures = useMemo(() => {
    if (!activeLayer) return [];
    return activeLayer.data.features.filter((feature) => {
      // 1. Color/Category filter
      if (colorFilter !== "all") {
        const category = getFeatureCategory(feature);
        if (category !== colorFilter) return false;
      }

      // 2. Query filter
      if (!tableQuery.trim()) return true;
      if (!feature.properties) return false;

      return Object.values(feature.properties).some((val) =>
        String(val).toLowerCase().includes(tableQuery.toLowerCase())
      );
    });
  }, [activeLayer, tableQuery, colorFilter]);

  const ITEMS_PER_PAGE = 15;
  const totalPages = Math.ceil(filteredFeatures.length / ITEMS_PER_PAGE) || 1;

  const paginatedFeatures = useMemo(() => {
    const start = (currentPage - 1) * ITEMS_PER_PAGE;
    return filteredFeatures.slice(start, start + ITEMS_PER_PAGE);
  }, [filteredFeatures, currentPage]);

  // Export current layer data as JSON file download
  const exportLayerAsJson = () => {
    if (!activeLayer) return;
    const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(activeLayer.data, null, 2));
    const downloadAnchor = document.createElement("a");
    downloadAnchor.setAttribute("href", dataStr);
    downloadAnchor.setAttribute("download", `${activeLayer.id}-export.geojson`);
    document.body.appendChild(downloadAnchor);
    downloadAnchor.click();
    downloadAnchor.remove();
  };

  return (
    <div className="bg-white border border-slate-200/80 rounded-2xl shadow-md overflow-hidden font-sans">
      
      {/* Table Toggle Header area */}
      <div 
        onClick={() => setIsOpen(!isOpen)}
        className="px-4 py-3 bg-slate-50 border-b border-slate-100 flex items-center justify-between cursor-pointer select-none"
      >
        <div className="flex items-center gap-2">
          <Table className="w-4 h-4 text-slate-500" />
          <h3 className="font-semibold text-slate-800 text-xs">
            {isRtl ? "جدول البيانات الجغرافية التفصيلي" : "Spatial Attribute Data Table"}
          </h3>
          <span className="bg-slate-200 px-2 py-0.5 rounded-full text-[10px] text-slate-600 font-medium">
            {activeLayer ? filteredFeatures.length : 0} من {activeLayer ? activeLayer.data.features.length : 0} {isRtl ? "معلم" : "features"}
          </span>
        </div>

        <div className="flex items-center gap-3">
          {isOpen ? (
            <ChevronDown className="w-4 h-4 text-slate-400" />
          ) : (
            <ChevronUp className="w-4 h-4 text-slate-400" />
          )}
        </div>
      </div>

      {isOpen && (
        <div className="p-4 flex flex-col gap-4 animate-fadeIn">
          {/* Layer selection mapping and export controls */}
          <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs text-slate-500 font-medium">
                {isRtl ? "عرض طبقة جغرافية:" : "Active Layer:"}
              </span>
              <select
                value={selectedLayerId}
                onChange={(e) => setSelectedLayerId(e.target.value)}
                className="text-xs font-medium border border-slate-200 rounded-lg px-2.5 py-1.5 focus:outline-none focus:border-sky-500 bg-white cursor-pointer hover:bg-slate-50/50"
              >
                {layers.map((layer) => (
                  <option key={layer.id} value={layer.id}>
                    {isRtl ? layer.nameAr : layer.name}
                  </option>
                ))}
              </select>
            </div>

            {/* Export and Fit Bounds */}
            {activeLayer && (
              <div className="flex items-center gap-2 flex-wrap">
                <button
                  onClick={() => onFitBounds(activeLayer.id)}
                  className="flex items-center gap-1 px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-xs rounded-lg transition-all"
                >
                  <ZoomIn className="w-3.5 h-3.5" />
                  <span>{isRtl ? "مطابقة وتصغير الخريطة" : "Fit map"}</span>
                </button>
                
                {onUpdateStyle && (
                  <>
                    {isEditingName ? (
                      <div className="flex items-center gap-1 animate-fadeIn">
                        <input
                          type="text"
                          value={editNameValue}
                          onChange={(e) => setEditNameValue(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") handleSaveName();
                            if (e.key === "Escape") setIsEditingName(false);
                          }}
                          className="text-xs px-2.5 py-1.5 border border-sky-400 rounded-lg focus:outline-none focus:ring-1 focus:ring-sky-500 bg-white min-w-[140px]"
                          placeholder={isRtl ? "اسم الطبقة الجديد..." : "New layer name..."}
                          autoFocus
                        />
                        <button
                          onClick={handleSaveName}
                          className="p-1.5 text-emerald-600 hover:bg-emerald-50 rounded-lg border border-emerald-200 transition-colors bg-white flex items-center justify-center shadow-sm"
                          title={isRtl ? "حفظ" : "Save"}
                        >
                          <Check className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => setIsEditingName(false)}
                          className="p-1.5 text-rose-500 hover:bg-rose-50 rounded-lg border border-rose-200 transition-colors bg-white flex items-center justify-center shadow-sm"
                          title={isRtl ? "إلغاء" : "Cancel"}
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ) : (
                      <button
                        onClick={() => {
                          setEditNameValue(isRtl ? activeLayer.nameAr || activeLayer.name : activeLayer.name);
                          setIsEditingName(true);
                        }}
                        className="flex items-center gap-1 px-2.5 py-1.5 bg-amber-50 hover:bg-amber-100 text-amber-700 font-semibold text-xs rounded-lg transition-all border border-amber-200 shadow-sm"
                        title={isRtl ? "تغيير اسم الطبقة" : "Rename Layer"}
                      >
                        <Pencil className="w-3 h-3 text-amber-600" />
                        <span>{isRtl ? "تعديل الاسم" : "Edit Name"}</span>
                      </button>
                    )}
                  </>
                )}

                <button
                  onClick={exportLayerAsJson}
                  className="flex items-center gap-1 px-3 py-1.5 bg-sky-600 hover:bg-sky-700 text-white font-semibold text-xs rounded-lg transition-all shadow-sm"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>{isRtl ? "تصدير بصيغة GeoJSON" : "Export GeoJSON"}</span>
                </button>
              </div>
            )}
          </div>

          {/* Quick filter block */}
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input
              type="text"
              placeholder={isRtl ? "ابحث وصَفّ جدول المعالم..." : "Search and filter rows..."}
              value={tableQueryInput}
              onChange={(e) => setTableQueryInput(e.target.value)}
              className="w-full text-xs py-2 pl-9 pr-4 focus:outline-none bg-slate-50/70 border border-slate-200/80 rounded-lg placeholder-slate-400 focus:border-sky-500 focus:bg-white"
            />
          </div>

          {/* Table Container scroll area */}
          <div className="border border-slate-150 rounded-xl overflow-hidden shadow-sm">
            <div className="overflow-x-auto max-h-60 custom-scrollbar">
              {activeLayer && filteredFeatures.length > 0 ? (
                <table className="w-full text-xs text-left border-collapse bg-white">
                  <thead>
                    <tr className="bg-slate-50/80 border-b border-slate-100 font-semibold text-slate-600">
                      <th className="px-4 py-2.5 text-center w-12">{isRtl ? "فحص" : "Inspect"}</th>
                      {columns.map((col) => (
                        <th key={col} className={`px-4 py-2.5 font-medium ${isRtl ? "text-right" : "text-left"}`}>
                          {col}
                        </th>
                      ))}
                      <th className={`px-4 py-2.5 font-medium ${isRtl ? "text-right" : "text-left"}`}>
                        {isRtl ? "نوع الهيكل" : "Type"}
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {paginatedFeatures.map((feature, index) => {
                      const geomType = feature.geometry ? feature.geometry.type : "Unknown";
                      const coordinates = feature.geometry ? feature.geometry.coordinates : null;

                      return (
                        <tr
                          key={feature.id || index}
                          className="hover:bg-slate-50/60 transition-colors group cursor-pointer"
                          onClick={() =>
                            onSelectFeature({
                              layerId: activeLayer.id,
                              layerName: activeLayer.name,
                              layerNameAr: activeLayer.nameAr,
                              properties: feature.properties || {},
                              geometryType: geomType,
                              coordinates: coordinates,
                            })
                          }
                        >
                          <td className="px-4 py-2 text-center">
                            <button
                              type="button"
                              className="p-1 rounded bg-slate-50 group-hover:bg-sky-50 text-slate-400 group-hover:text-sky-600 transition-colors"
                              title={isRtl ? "عرض وتكبير المعلم على الخريطة" : "Highlight on map"}
                            >
                              <ZoomIn className="w-3.5 h-3.5" />
                            </button>
                          </td>
                          {columns.map((col, colIdx) => {
                            const isPrimary = colIdx === 0;
                            const val = String(feature.properties?.[col] ?? "-");
                            const category = getFeatureCategory(feature);
                            const emoji = category === "doctor" ? "🩺 " : category === "shop" ? "🛍️ " : "📍 ";
                            return (
                              <td key={col} className={`px-4 py-2 text-slate-700 truncate max-w-[180px] ${isRtl ? "text-right" : "text-left"}`} title={val}>
                                {isPrimary ? (
                                  <span className="flex items-center gap-1">
                                    <span className="text-sm select-none shrink-0">{emoji}</span>
                                    <span className="truncate">{val}</span>
                                  </span>
                                ) : (
                                  val
                                )}
                              </td>
                            );
                          })}
                          <td className={`px-4 py-2 ${isRtl ? "text-right" : "text-left"}`}>
                            <span className="px-1.5 py-0.5 rounded bg-slate-100 group-hover:bg-indigo-50/50 text-[10px] text-slate-500 font-mono">
                              {geomType}
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              ) : (
                <div className="py-12 text-center text-slate-400 text-xs">
                  {isRtl ? "لا توجد معالم تطابق بحثك أو لم يتم اختيار طبقة جغرافية بعد." : "No features found in selected layer."}
                </div>
              )}
            </div>

            {/* Pagination controls footer */}
            {activeLayer && filteredFeatures.length > ITEMS_PER_PAGE && (
              <div className="bg-slate-50 border-t border-slate-100 px-4 py-2 flex items-center justify-between text-xs text-slate-500 select-none">
                <div>
                  {isRtl ? (
                    <span>
                      عرض {" "}
                      <span className="font-semibold text-slate-700 font-mono">
                        {Math.min((currentPage - 1) * ITEMS_PER_PAGE + 1, filteredFeatures.length)}
                      </span>
                      {" - "}
                      <span className="font-semibold text-slate-700 font-mono">
                        {Math.min(currentPage * ITEMS_PER_PAGE, filteredFeatures.length)}
                      </span>{" "}
                      من أصل{" "}
                      <span className="font-semibold text-slate-700 font-mono">{filteredFeatures.length}</span>{" "}
                      عنصر
                    </span>
                  ) : (
                    <span>
                      Showing{" "}
                      <span className="font-semibold text-slate-700 font-mono">
                        {Math.min((currentPage - 1) * ITEMS_PER_PAGE + 1, filteredFeatures.length)}
                      </span>
                      {" - "}
                      <span className="font-semibold text-slate-700 font-mono">
                        {Math.min(currentPage * ITEMS_PER_PAGE, filteredFeatures.length)}
                      </span>{" "}
                      of{" "}
                      <span className="font-semibold text-slate-700 font-mono">{filteredFeatures.length}</span>{" "}
                      rows
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={currentPage === 1}
                    onClick={() => setCurrentPage((p) => Math.max(p - 1, 1))}
                    className={`px-2.5 py-1 rounded border text-[11px] font-semibold transition-all select-none ${
                      currentPage === 1
                        ? "bg-slate-100 text-slate-400 border-slate-200 cursor-not-allowed"
                        : "bg-white hover:bg-slate-100 text-slate-700 border-slate-250 shadow-xs"
                    }`}
                  >
                    {isRtl ? "السابق" : "Prev"}
                  </button>
                  <span className="text-slate-400 font-mono text-[11px]">
                    {currentPage} / {totalPages}
                  </span>
                  <button
                    type="button"
                    disabled={currentPage === totalPages}
                    onClick={() => setCurrentPage((p) => Math.min(p + 1, totalPages))}
                    className={`px-2.5 py-1 rounded border text-[11px] font-semibold transition-all select-none ${
                      currentPage === totalPages
                        ? "bg-slate-100 text-slate-400 border-slate-200 cursor-not-allowed"
                        : "bg-white hover:bg-slate-100 text-slate-700 border-slate-250 shadow-xs"
                    }`}
                  >
                    {isRtl ? "التالي" : "Next"}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
