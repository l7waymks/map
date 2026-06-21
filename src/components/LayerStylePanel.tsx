import React from "react";
import { Sliders, Eye, EyeOff, Trash2, Maximize, Palette, Type } from "lucide-react";
import { MapLayer } from "../types";

interface LayerStylePanelProps {
  layer: MapLayer;
  onUpdateStyle: (layerId: string, updates: Partial<MapLayer>) => void;
  onDeleteLayer: (layerId: string) => void;
  onFitBounds: (layerId: string) => void;
  isRtl: boolean;
}

export default function LayerStylePanel({
  layer,
  onUpdateStyle,
  onDeleteLayer,
  onFitBounds,
  isRtl,
}: LayerStylePanelProps) {
  // Extract all property keys available in the dataset features to let the user select as label
  const availableKeys: string[] = React.useMemo(() => {
    const keysSet = new Set<string>();
    layer.data.features.forEach((feature) => {
      if (feature.properties) {
        Object.keys(feature.properties).forEach((k) => keysSet.add(k));
      }
    });
    return Array.from(keysSet);
  }, [layer.data]);

  return (
    <div className="bg-slate-50 border border-slate-150 rounded-xl p-3 flex flex-col gap-3 font-sans text-xs">
      
      {/* Top Operations Panel */}
      <div className="flex items-center justify-between border-b border-slate-100 pb-2">
        <div className="flex items-center gap-1.5 font-medium text-slate-700">
          <Palette className="w-3.5 h-3.5 text-slate-400" />
          <span>{isRtl ? "مظهر وخصائص الطبقة" : "Layer appearance"}</span>
        </div>
        <div className="flex items-center gap-1.5">
          {/* Zoom to layer */}
          <button
            onClick={() => onFitBounds(layer.id)}
            className="p-1 text-slate-500 hover:text-slate-800 hover:bg-slate-200/50 rounded transition-all"
            title={isRtl ? "مطابقة أبعاد الخريطة مع المعالم" : "Pan & zoom to fit layer bounds"}
          >
            <Maximize className="w-3.5 h-3.5" />
          </button>
          {/* Delete layer */}
          <button
            onClick={() => onDeleteLayer(layer.id)}
            className="p-1 text-red-500 hover:text-red-700 hover:bg-red-50 rounded transition-all"
            title={isRtl ? "حذف الطبقة بالكامل" : "Delete layer"}
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Rename Layer Field */}
      <div className="flex flex-col gap-1.5 bg-white rounded-lg p-2.5 border border-slate-100">
        <label className="text-[10px] font-semibold text-slate-500">
          {isRtl ? "اسم الطبقة / ملف JSON الجغرافي:" : "Layer Name / Geospatial JSON Name:"}
        </label>
        <input
          type="text"
          value={isRtl ? layer.nameAr : layer.name}
          onChange={(e) => {
            const val = e.target.value;
            onUpdateStyle(layer.id, { name: val, nameAr: val });
          }}
          className="w-full text-xs px-2.5 py-1.5 border border-slate-250 rounded-lg focus:border-sky-500 focus:ring-1 focus:ring-sky-500 focus:outline-none bg-slate-50/50"
          placeholder={isRtl ? "أدخل اسمًا جديدًا للطبقة..." : "Enter new layer name..."}
        />
      </div>

      {/* Colors Grid and Weight sliders */}
      <div className="grid grid-cols-2 gap-3">
        {/* Fill Color */}
        <div className="flex flex-col gap-1">
          <label className="text-[10px] font-semibold text-slate-500">
            {isRtl ? "لون التعبئة / المعلم" : "Fill Color / Point color"}
          </label>
          <div className="flex items-center gap-2">
            <input
              type="color"
              value={layer.color}
              onChange={(e) => onUpdateStyle(layer.id, { color: e.target.value })}
              className="w-7 h-7 rounded border border-slate-200 p-0 cursor-pointer overflow-hidden bg-transparent"
            />
            <span className="font-mono text-[10px] text-slate-500 uppercase">{layer.color}</span>
          </div>
        </div>

        {/* Border / Stroke color */}
        <div className="flex flex-col gap-1">
          <label className="text-[10px] font-semibold text-slate-500">
            {isRtl ? "لون الإطار / الحدود" : "Stroke Color"}
          </label>
          <div className="flex items-center gap-2">
            <input
              type="color"
              value={layer.borderColor}
              onChange={(e) => onUpdateStyle(layer.id, { borderColor: e.target.value })}
              className="w-7 h-7 rounded border border-slate-200 p-0 cursor-pointer overflow-hidden bg-transparent"
            />
            <span className="font-mono text-[10px] text-slate-500 uppercase">{layer.borderColor}</span>
          </div>
        </div>
      </div>

      {/* Sliders Area */}
      <div className="flex flex-col gap-2 bg-white rounded-lg p-2.5 border border-slate-100">
        
        {/* Weight / Thickness */}
        <div className="flex flex-col gap-1">
          <div className="flex justify-between items-center text-[10px] text-slate-500">
            <span>{isRtl ? "سُمك الخط / الإطار:" : "Line Thickness:"}</span>
            <span className="font-mono">{layer.weight}px</span>
          </div>
          <input
            type="range"
            min="0.5"
            max="10"
            step="0.5"
            value={layer.weight}
            onChange={(e) => onUpdateStyle(layer.id, { weight: parseFloat(e.target.value) })}
            className="w-full h-1 bg-slate-100 rounded-lg appearance-none cursor-pointer accent-sky-600"
          />
        </div>

        {/* Fill Opacity */}
        <div className="flex flex-col gap-1">
          <div className="flex justify-between items-center text-[10px] text-slate-500">
            <span>{isRtl ? "درجة التعتيم (الشفافية):" : "Fill Opacity:"}</span>
            <span className="font-mono">{Math.round(layer.fillOpacity * 100)}%</span>
          </div>
          <input
            type="range"
            min="0"
            max="1"
            step="0.05"
            value={layer.fillOpacity}
            onChange={(e) => onUpdateStyle(layer.id, { fillOpacity: parseFloat(e.target.value) })}
            className="w-full h-1 bg-slate-100 rounded-lg appearance-none cursor-pointer accent-sky-600"
          />
        </div>

        {/* Point marker radius */}
        <div className="flex flex-col gap-1">
          <div className="flex justify-between items-center text-[10px] text-slate-500">
            <span>{isRtl ? "نطاق وحجم النقاط:" : "Point Radius:"}</span>
            <span className="font-mono">{layer.radius}px</span>
          </div>
          <input
            type="range"
            min="3"
            max="30"
            step="1"
            value={layer.radius}
            onChange={(e) => onUpdateStyle(layer.id, { radius: parseInt(e.target.value) })}
            className="w-full h-1 bg-slate-100 rounded-lg appearance-none cursor-pointer accent-sky-600"
          />
        </div>
      </div>

      {/* Label and Tooltip configuration */}
      <div className="flex flex-col gap-2 bg-white rounded-lg p-2.5 border border-slate-100">
        <div className="flex items-center justify-between">
          <span className="text-[10px] font-semibold text-slate-600 flex items-center gap-1">
            <Type className="w-3 h-3 text-slate-400" />
            {isRtl ? "عرض تسميات الخريطة (Labels)" : "Show Map Labels"}
          </span>
          <input
            type="checkbox"
            checked={layer.showLabels}
            onChange={(e) => onUpdateStyle(layer.id, { showLabels: e.target.checked })}
            className="rounded text-sky-600 border-slate-300 focus:ring-sky-500 w-3.5 h-3.5 cursor-pointer"
          />
        </div>

        {layer.showLabels && (
          <div className="flex flex-col gap-1 mt-1">
            <label className="text-[9px] text-slate-400 font-medium">
              {isRtl ? "عمود مصدر التسمية التلقائي:" : "Choose Property for Label:"}
            </label>
            {availableKeys.length > 0 ? (
              <select
                value={layer.labelField || ""}
                onChange={(e) => onUpdateStyle(layer.id, { labelField: e.target.value })}
                className="w-full px-2 py-1 text-[11px] rounded border border-slate-200 bg-slate-50 focus:outline-none focus:border-sky-300 cursor-pointer"
              >
                <option value="">{isRtl ? "تلقائي (أفضل تطابق)" : "Auto-detect (best fit)"}</option>
                {availableKeys.map((key) => (
                  <option key={key} value={key}>
                    {key}
                  </option>
                ))}
              </select>
            ) : (
              <span className="text-[9px] text-slate-400 italic">
                {isRtl ? "(لا تتوفر خصائص نصية في معالم الطبقة)" : "(No properties found)"}
              </span>
            )}
          </div>
        )}
      </div>

    </div>
  );
}
