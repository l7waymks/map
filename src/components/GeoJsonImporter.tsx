import React, { useState, useRef } from "react";
import { Upload, FileCode, CheckCircle, AlertTriangle, Play, HelpCircle } from "lucide-react";
import { GeoJSONDataset, MapLayer } from "../types";

interface GeoJsonImporterProps {
  onImport: (layer: Omit<MapLayer, "id" | "createdTime">) => void;
  isRtl: boolean;
}

// Simple test samples
const simplePointSample = {
  type: "FeatureCollection",
  features: [
    {
      type: "Feature",
      geometry: {
        type: "Point",
        coordinates: [35.2137, 31.7683]
      },
      properties: {
        "الاسم": "القدس الشريف",
        "Name (EN)": "Jerusalem",
        "النوع": "مدينة تاريخية وعاصمة دينية",
        "الوصف": "من أقدم وأقدس مدن العالم ولها وجدان تاريخي فريد."
      }
    }
  ]
};

const simpleTriangleSample = {
  type: "FeatureCollection",
  features: [
    {
      type: "Feature",
      geometry: {
        type: "Polygon",
        coordinates: [
          [
            [44.0, 24.0],
            [48.0, 24.0],
            [46.0, 27.0],
            [44.0, 24.0]
          ]
        ]
      },
      properties: {
        "الاسم": "مثلث العباقرة التجريبي",
        "الوصف": "مضلع وهمي لتلوين الخريطة واختبار المعالم الجغرافية.",
        "المساحة": "نطاق بري واسع"
      }
    }
  ]
};

export default function GeoJsonImporter({ onImport, isRtl }: GeoJsonImporterProps) {
  const [inputText, setInputText] = useState("");
  const [layerName, setLayerName] = useState("");
  const [dragActive, setDragActive] = useState(false);
  const [errorStatus, setErrorStatus] = useState<string | null>(null);
  const [successStatus, setSuccessStatus] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Parse and validate GeoJSON string
  const processGeoJsonText = (rawText: string, customName?: string) => {
    setErrorStatus(null);
    setSuccessStatus(null);
    
    if (!rawText.trim()) {
      setErrorStatus(isRtl ? "الرجاء إدخال بيانات JSON أولاً." : "Please enter some JSON data first.");
      return;
    }

    try {
      const parsed = JSON.parse(rawText);

      // Validation structure checking
      let geojsonDataset: GeoJSONDataset;

      if (parsed.type === "FeatureCollection") {
        geojsonDataset = parsed;
      } else if (parsed.type === "Feature") {
        // Enforce FeatureCollection wrapper
        geojsonDataset = {
          type: "FeatureCollection",
          features: [parsed],
        };
      } else if (parsed.type === "GeometryCollection") {
        // Wrap geometries into features
        const features = (parsed.geometries || []).map((geom: any, idx: number) => ({
          type: "Feature" as const,
          id: `geom-${idx}`,
          geometry: geom,
          properties: { id: idx, info: "مستخرج من باقة هندسية" },
        }));
        geojsonDataset = {
          type: "FeatureCollection",
          features: features,
        };
      } else {
        // Try to recover if it is just a plain array of features or coordinates
        if (Array.isArray(parsed)) {
          const validFeatures = parsed.filter((f) => f.type === "Feature" || f.geometry);
          if (validFeatures.length > 0) {
            geojsonDataset = {
              type: "FeatureCollection",
              features: validFeatures,
            };
          } else {
            throw new Error("Format not recognized. Missing geometry metadata.");
          }
        } else {
          throw new Error("Must be a FeatureCollection, Feature, or GeometryCollection.");
        }
      }

      // Final check on structure count
      if (!geojsonDataset.features || geojsonDataset.features.length === 0) {
        setErrorStatus(
          isRtl
            ? "لا توجد معالم جغرافية (features) صالحة داخل الملف."
            : "No valid geographic features found inside the dataset."
        );
        return;
      }

      // Auto-assign properties if completely missing
      geojsonDataset.features.forEach((feature, idx) => {
        if (!feature.properties) feature.properties = {};
        if (!feature.id) feature.id = `feat-${idx + 1}`;
      });

      const finalName = (customName || layerName || "").trim() || 
        (isRtl ? `طبقة مخصصة #${Math.floor(Math.random() * 1000)}` : `Custom Layer #${Math.floor(Math.random() * 1000)}`);

      // Default Style Selection
      const randomColors = [
        { color: "#3b82f6", stroke: "#1d4ed8" }, // Blue
        { color: "#10b981", stroke: "#047857" }, // Emerald
        { color: "#ec4899", stroke: "#be185d" }, // Pink
        { color: "#8b5cf6", stroke: "#6d28d9" }, // Purple
        { color: "#f97316", stroke: "#c2410c" }, // Orange
      ];
      const selectStyle = randomColors[Math.floor(Math.random() * randomColors.length)];

      onImport({
        name: finalName,
        nameAr: finalName,
        data: geojsonDataset,
        visible: true,
        color: selectStyle.color,
        borderColor: selectStyle.stroke,
        weight: 2,
        opacity: 0.9,
        fillOpacity: 0.45,
        radius: 8,
        showLabels: true,
        labelField: "",
      });

      setSuccessStatus(
        isRtl
          ? `تم استيراد الطبقة بنجاح! تحتوي على ${geojsonDataset.features.length} معالم جغرافية.`
          : `Layer imported successfully with ${geojsonDataset.features.length} features.`
      );
      setInputText("");
      setLayerName("");
    } catch (err: any) {
      console.error(err);
      setErrorStatus(
        isRtl
          ? `خطأ في صياغة JSON: ${err.message}`
          : `JSON Parsing Error: ${err.message}`
      );
    }
  };

  // Drag & Drop Utilities
  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActive(true);
    } else if (e.type === "dragleave") {
      setDragActive(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);

    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleFile(e.dataTransfer.files[0]);
    }
  };

  const handleFile = (file: File) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const text = e.target?.result as string;
      // strip extension for layer name
      const nameWithoutExt = file.name.replace(/\.[^/.]+$/, "");
      processGeoJsonText(text, nameWithoutExt);
    };
    reader.onerror = () => {
      setErrorStatus(isRtl ? "عذرًا، حدث خطأ أثناء قراءة الملف." : "Error reading chosen file.");
    };
    reader.readAsText(file);
  };

  const onFileInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      handleFile(e.target.files[0]);
    }
  };

  const loadTextSample = (sampleType: "point" | "polygon") => {
    const sample = sampleType === "point" ? simplePointSample : simpleTriangleSample;
    setInputText(JSON.stringify(sample, null, 2));
    setLayerName(
      sampleType === "point"
        ? (isRtl ? "نقطة عينة القدس" : "Jerusalem Point Sample")
        : (isRtl ? "مضلع عينة مثلث" : "Triangle Polygon Sample")
    );
  };

  const triggerFileInput = () => {
    fileInputRef.current?.click();
  };

  return (
    <div className="flex flex-col gap-4 font-sans text-sm">
      {/* File Upload Drag-Drop Frame */}
      <div
        className={`relative border-2 border-dashed rounded-xl p-6 text-center transition-all ${
          dragActive
            ? "border-sky-500 bg-sky-50/50"
            : "border-slate-200 hover:border-slate-300 bg-slate-50/50"
        }`}
        onDragEnter={handleDrag}
        onDragLeave={handleDrag}
        onDragOver={handleDrag}
        onDrop={handleDrop}
      >
        <input
          ref={fileInputRef}
          type="file"
          accept=".json,.geojson"
          className="hidden"
          onChange={onFileInputChange}
        />
        
        <div className="flex flex-col items-center justify-center gap-2">
          <Upload className="w-8 h-8 text-slate-400" />
          <h3 className="font-semibold text-slate-700">
            {isRtl ? "اسحب وأفلت ملف GeoJSON هنا" : "Drag and drop GeoJSON file"}
          </h3>
          <p className="text-xs text-slate-500">
            {isRtl ? "أو اضغط لاختيار ملف من جهازك يدعم صيغ  .json / .geojson" : "Or browse files supporting .json or .geojson extensions"}
          </p>
          <button
            type="button"
            onClick={triggerFileInput}
            className="mt-2 px-3 py-1.5 text-xs font-semibold text-sky-600 bg-sky-50 hover:bg-sky-100 rounded-lg transition-colors border border-sky-100"
          >
            {isRtl ? "تصفح الملفات" : "Choose File"}
          </button>
        </div>
      </div>

      {/* Paste text area */}
      <div className="flex flex-col gap-2">
        <label className="text-xs font-semibold text-slate-600 flex justify-between items-center">
          <span>{isRtl ? "أو الصق الكود الجغرافي مباشرة (GeoJSON)" : "Or paste GeoJSON code below"}</span>
          <div className="flex gap-1.5">
            <button
              onClick={() => loadTextSample("point")}
              className="text-[10px] bg-slate-100 hover:bg-slate-200 text-slate-600 px-1.5 py-0.5 rounded"
            >
              {isRtl ? "+ نقطة تجريبية" : "+ Point Sample"}
            </button>
            <button
              onClick={() => loadTextSample("polygon")}
              className="text-[10px] bg-slate-100 hover:bg-slate-200 text-slate-600 px-1.5 py-0.5 rounded"
            >
              {isRtl ? "+ مضلع تجريبي" : "+ Polygon Sample"}
            </button>
          </div>
        </label>
        
        <div className="flex flex-col gap-2 bg-white rounded-lg border border-slate-200 p-1.5">
          <input
            type="text"
            placeholder={isRtl ? "اسم الطبقة (مثال: حدود مدينتي)" : "Layer Name (e.g., My Cities)"}
            value={layerName}
            onChange={(e) => setLayerName(e.target.value)}
            className="w-full text-xs px-2.5 py-1.5 border border-slate-100 rounded focus:outline-none focus:border-sky-300"
          />
          <textarea
            placeholder={
              isRtl
                ? "ألصق مصفوفة الإحداثيات أو GeoJSON Feature/FeatureCollection هنا..."
                : "Paste your GeoJSON Feature or FeatureCollection here..."
            }
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            className="w-full h-28 text-xs font-mono p-2.5 border border-slate-100 rounded focus:outline-none focus:border-sky-300 custom-scrollbar resize-none"
          />
        </div>
      </div>

      {/* Feedback status indicators */}
      {errorStatus && (
        <div className="flex gap-2 items-start bg-red-50 text-red-700 text-xs p-2.5 rounded-lg border border-red-100">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{errorStatus}</span>
        </div>
      )}

      {successStatus && (
        <div className="flex gap-2 items-center bg-emerald-50 text-emerald-800 text-xs p-2.5 rounded-lg border border-emerald-100 animate-pulse">
          <CheckCircle className="w-4 h-4 shrink-0" />
          <span>{successStatus}</span>
        </div>
      )}

      {/* Execution submit item */}
      <button
        onClick={() => processGeoJsonText(inputText)}
        className="w-full flex items-center justify-center gap-1.5 py-2.5 bg-slate-900 hover:bg-slate-800 text-white rounded-lg text-xs font-semibold leading-none shadow transition-all duration-200"
      >
        <Play className="w-3.5 h-3.5" />
        <span>{isRtl ? "استيراد ورسم البيانات على الخريطة" : "Process and Render Layer"}</span>
      </button>

      {/* Help block explanation of GeoJSON */}
      <div className="bg-slate-100/50 p-3 rounded-lg border border-slate-150 text-[11px] text-slate-500 leading-relaxed flex items-start gap-2">
        <HelpCircle className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
        <div>
          <b className="text-slate-600 block mb-0.5">
            {isRtl ? "ما هي صيغة GeoJSON؟" : "What is GeoJSON?"}
          </b>
          {isRtl
            ? "هي تمثيل موحد لبيانات المواقع الجغرافية كقيمة نصية مجمعة. تدعم تحديد النقاط (Points)، الخطوط (LineString)، والمساحات المعزولة كالمضلعات (Polygons) مع قائمة خصائص كاملة."
            : "It is an open standard format designed for representing simple geographical features, along with their non-spatial attributes. Supports Points, LineStrings, and Polygons."}
        </div>
      </div>
    </div>
  );
}
