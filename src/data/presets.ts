import { MapLayer } from "../types";

// 1. World Capitals Presets
export const worldCapitalsPreset: MapLayer = {
  id: "preset-capitals",
  name: "World Capitals",
  nameAr: "العواصم العالمية الكبرى",
  visible: true,
  color: "#3b82f6", // Blue
  borderColor: "#1e3a8a",
  weight: 2,
  opacity: 1,
  fillOpacity: 0.85,
  radius: 8,
  showLabels: true,
  labelField: "الاسم (عربي)",
  createdTime: Date.now(),
  data: {
    type: "FeatureCollection",
    features: [
      {
        type: "Feature",
        id: "cap-cairo",
        geometry: {
          type: "Point",
          coordinates: [31.2357, 30.0444]
        },
        properties: {
          "الاسم (عربي)": "القاهرة",
          "Name (EN)": "Cairo",
          "الدولة": "مصر",
          "Country": "Egypt",
          "عدد السكان (مليون)": 9.5,
          "التاريخ": "تأسست عام 969 ميلادي على يد الفاطميين ومشهورة بمدينة الألف مئذنة.",
          "الموقع الإلكتروني": "https://ar.wikipedia.org/wiki/القاهرة"
        }
      },
      {
        type: "Feature",
        id: "cap-riyadh",
        geometry: {
          type: "Point",
          coordinates: [46.7196, 24.7136]
        },
        properties: {
          "الاسم (عربي)": "الرياض",
          "Name (EN)": "Riyadh",
          "الدولة": "المملكة العربية السعودية",
          "Country": "Saudi Arabia",
          "عدد السكان (مليون)": 7.6,
          "التاريخ": "العاصمة التاريخية والسياسية للمملكة ومركز تنموي واقتصادي رائد.",
          "الموقع الإلكتروني": "https://ar.wikipedia.org/wiki/الرياض"
        }
      },
      {
        type: "Feature",
        id: "cap-baghdad",
        geometry: {
          type: "Point",
          coordinates: [44.3615, 33.3128]
        },
        properties: {
          "الاسم (عربي)": "بغداد",
          "Name (EN)": "Baghdad",
          "الدولة": "العراق",
          "Country": "Iraq",
          "عدد السكان (مليون)": 8.1,
          "التاريخ": "عاصمة الخلافة العباسية التاريخية ودار الحكمة ومركز العلوم والفلسفة القديم.",
          "الموقع الإلكتروني": "https://ar.wikipedia.org/wiki/بغداد"
        }
      },
      {
        type: "Feature",
        id: "cap-tokyo",
        geometry: {
          type: "Point",
          coordinates: [139.6503, 35.6762]
        },
        properties: {
          "الاسم (عربي)": "طوكيو",
          "Name (EN)": "Tokyo",
          "الدولة": "اليابان",
          "Country": "Japan",
          "عدد السكان (مليون)": 14.0,
          "التاريخ": "أكبر حاضرة سكانية في العالم ومزيج فريد من التكنولوجيا الفائقة والتقاليد العريقة.",
          "الموقع الإلكتروني": "https://ar.wikipedia.org/wiki/طوكيو"
        }
      },
      {
        type: "Feature",
        id: "cap-paris",
        geometry: {
          type: "Point",
          coordinates: [2.3522, 48.8566]
        },
        properties: {
          "الاسم (عربي)": "باريس",
          "Name (EN)": "Paris",
          "الدولة": "فرنسا",
          "Country": "France",
          "عدد السكان (مليون)": 2.1,
          "التاريخ": "مدينة الأنوار التاريخية، مركز عالمي للفن والأزياء والطهي والثقافة العالمية.",
          "الموقع الإلكتروني": "https://ar.wikipedia.org/wiki/باريس"
        }
      },
      {
        type: "Feature",
        id: "cap-london",
        geometry: {
          type: "Point",
          coordinates: [-0.1278, 51.5074]
        },
        properties: {
          "الاسم (عربي)": "لندن",
          "Name (EN)": "London",
          "الدولة": "المملكة المتحدة",
          "Country": "United Kingdom",
          "عدد السكان (مليون)": 8.9,
          "التاريخ": "عاصمة تاريخية على نهر التايمز، تجمع بين متاحف عريقة وقوة مالية متطورة.",
          "الموقع الإلكتروني": "https://ar.wikipedia.org/wiki/لندن"
        }
      }
    ]
  }
};

// 2. World Wonders & Landmarks
export const worldWondersPreset: MapLayer = {
  id: "preset-wonders",
  name: "World Wonders",
  nameAr: "عجائب معمارية وبيئية",
  visible: true,
  color: "#eab308", // Yellow
  borderColor: "#854d0e",
  weight: 2.5,
  opacity: 1,
  fillOpacity: 0.9,
  radius: 10,
  showLabels: true,
  labelField: "المعلم (عربي)",
  createdTime: Date.now() - 1000,
  data: {
    type: "FeatureCollection",
    features: [
      {
        type: "Feature",
        id: "wonder-pyramids",
        geometry: {
          type: "Point",
          coordinates: [31.1342, 29.9792]
        },
        properties: {
          "المعلم (عربي)": "أهرامات الجيزة",
          "Name (EN)": "Giza Pyramids",
          "الدولة": "مصر",
          "التصنيف": "إحدى عجائب الدنيا السبع القديمة المتبقية",
          "الوصف": "مقابر ملوكية للفراعنة خوفو وخفرع ومنقرع بنيت قبل أكثر من 4500 عام وتحتفظ بجاذبيتها المعمارية.",
          "سنة التشييد التقديرية": "2560 قبل الميلاد"
        }
      },
      {
        type: "Feature",
        id: "wonder-petra",
        geometry: {
          type: "Point",
          coordinates: [35.4444, 30.3285]
        },
        properties: {
          "المعلم (عربي)": "البتراء (المدينة الوردية)",
          "Name (EN)": "Petra",
          "الدولة": "الأردن",
          "التصنيف": "عجائب الدنيا السبع الجديدة",
          "الوصف": "مدينة كاملة منحوتة في الصخور الوردية أسستها حضارة الأنباط العربية وتتميز بنظام ري متطور وقصور فريدة.",
          "الأهمية المعمارية": "ممر السيق والجرن (الخزنة)"
        }
      },
      {
        type: "Feature",
        id: "wonder-colosseum",
        geometry: {
          type: "Point",
          coordinates: [12.4922, 41.8902]
        },
        properties: {
          "المعلم (عربي)": "المدرج الروماني (الكولوسيوم)",
          "Name (EN)": "The Colosseum",
          "الدولة": "إيطاليا",
          "التصنيف": "عجائب الدنيا السبع الجديدة",
          "الوصف": "أكبر مدرج روماني تاريخي في قلب روما، كان يتسع لحوالي 50 ألف متفرج لمتابعة قتالات المصارعين.",
          "سنة الافتتاح": "80 ميلادي"
        }
      },
      {
        type: "Feature",
        id: "wonder-tajmahal",
        geometry: {
          type: "Point",
          coordinates: [78.0421, 27.1751]
        },
        properties: {
          "المعلم (عربي)": "تاج محل",
          "Name (EN)": "Taj Mahal",
          "الدولة": "الهند",
          "التصنيف": "عجائب الدنيا السبع الجديدة",
          "الوصف": "ضريح رائع من الرخام الأبيض أقامه الإمبراطور شاه جهان لتخليد ذكرى زوجته الراحلة ممتاز محل ويمثل قمة الفن المغولي.",
          "المدينة": "أغرة"
        }
      }
    ]
  }
};

// 3. World Rivers and Sea Routes (LineString example)
export const globalRiversPreset: MapLayer = {
  id: "preset-rivers",
  name: "Major Rivers",
  nameAr: "أنهار كبرى وممرات مائية",
  visible: false,
  color: "#06b6d4", // Cyan
  borderColor: "#0891b2",
  weight: 4,
  opacity: 0.9,
  fillOpacity: 0.5,
  radius: 6,
  showLabels: true,
  labelField: "النهر",
  createdTime: Date.now() - 2000,
  data: {
    type: "FeatureCollection",
    features: [
      {
        type: "Feature",
        id: "river-nile",
        geometry: {
          type: "LineString",
          coordinates: [
            [34.8888, 0.4357],   // Victoria lake
            [31.5712, 4.8513],   // Juba
            [32.5599, 15.5007],  // Khartoum
            [32.5298, 22.0125],  // Aswan / Nasser Lake
            [32.8943, 24.0889],  // Luxor
            [31.2357, 30.0444],  // Cairo
            [31.2588, 31.4179]   // Damietta / Mouth
          ]
        },
        properties: {
          "النهر": "نهر النيل",
          "River (EN)": "The Nile River",
          "الطول التقديري (كم)": 6650,
          "المصب": "البحر الأبيض المتوسط",
          "الدول الرئيسية": "مصر، السودان، إثيوبيا، أوغندا, تنزانيا",
          "الأهمية التاريخية": "مهد وراعي الحضارة المصرية القديمة والمصدر الأساسي للمياه لأكثر من 10 دول."
        }
      }
    ]
  }
};

// 4. Custom Polygons (Polygon example, like the Bermuda Triangle and the Great Green Wall path etc)
export const customRegionsPreset: MapLayer = {
  id: "preset-regions",
  name: "Bermuda Triangle & Geographic Polygons",
  nameAr: "أقاليم جغرافية ومضلعات مخصصة",
  visible: false,
  color: "#f43f5e", // Rose
  borderColor: "#be123c",
  weight: 2,
  opacity: 0.8,
  fillOpacity: 0.35,
  radius: 6,
  showLabels: true,
  labelField: "الإقليم",
  createdTime: Date.now() - 3000,
  data: {
    type: "FeatureCollection",
    features: [
      {
        type: "Feature",
        id: "poly-bermuda",
        geometry: {
          type: "Polygon",
          coordinates: [
            [
              [-80.1918, 25.7743], // Miami
              [-66.1057, 18.4655], // San Juan, Puerto Rico
              [-64.7505, 32.3078], // Bermuda
              [-80.1918, 25.7743]  // Back to Miami
            ]
          ]
        },
        properties: {
          "الإقليم": "مثلث برمودا الغامض",
          "Region (EN)": "Bermuda Triangle",
          "المساحة التقديرية": "مليون كيلومتر مربع",
          "الموقع": "المحيط الأطلسي",
          "الأساطير": "اشتهر تاريخياً بسبب التقارير الغامضة والإشاعات حول اختفاء بعض السفن والطائرات."
        }
      }
    ]
  }
};

// 5. Veterinary & Pet Store Locations Preset
export const animalLocationsPreset: MapLayer = {
  id: "preset-animals",
  name: "Pet Clinics & Stores",
  nameAr: "عيادات ومتاجر ومستلزمات الحيوانات",
  visible: true,
  color: "#3b82f6", // Default fallback Blue, but dynamically overriden in MapComponent
  borderColor: "#1e3a8a",
  weight: 2,
  opacity: 1,
  fillOpacity: 0.9,
  radius: 9,
  showLabels: true,
  labelField: "الاسم (عربي)",
  createdTime: Date.now(),
  data: {
    type: "FeatureCollection",
    features: [
      {
        type: "Feature",
        id: "animal-vet-riyadh",
        geometry: {
          type: "Point",
          coordinates: [46.6753, 24.7116]
        },
        properties: {
          "الاسم (عربي)": "عيادة الرياض البيطرية الحديثة (طبيب حيوانات)",
          "Name (EN)": "Modern Riyadh Vet Clinic (Doctor)",
          "النوع": "طبيب وعيادة بيطرية للحيوانات الأليفة",
          "الدولة": "المملكة العربية السعودية",
          "المدينة": "الرياض",
          "المستلزمات المتوفرة": "تطعيمات، جراحة عامة، رعاية عاجلة بكادر طبي كامل.",
          "الهاتف": "+966-50-1234567"
        }
      },
      {
        type: "Feature",
        id: "animal-shop-riyadh",
        geometry: {
          type: "Point",
          coordinates: [46.7234, 24.7301]
        },
        properties: {
          "الاسم (عربي)": "متجر أليفي لغذاء ومستلزمات القطط والكلاب",
          "Name (EN)": "Aleefi Pet Store & Supplies",
          "النوع": "متجر ومحل حيوانات أليفة وأغذية",
          "الدولة": "المملكة العربية السعودية",
          "المدينة": "الرياض",
          "المنتجات": "أغذية مستوردة، ألعاب قطط، بيوت حيوانات، أقفاص طيور.",
          "ساعات العمل": "9:00 صباحاً - 11:30 مساءً"
        }
      },
      {
        type: "Feature",
        id: "animal-vet-cairo",
        geometry: {
          type: "Point",
          coordinates: [31.3301, 30.1002]
        },
        properties: {
          "الاسم (عربي)": "عيادة هليوبوليس للحيوانات الأليفة (دكتور بيطري)",
          "Name (EN)": "Heliopolis Pet & Vet Clinic (Doctor)",
          "النوع": "طبيب وعيادة بيطرية للحيوانات الأليفة",
          "الدولة": "مصر",
          "المدينة": "القاهرة",
          "التخصص": "طب أطفال الحيوان، فحص سونار وتحاليل دم، قص أظافر وتجميل.",
          "حالة الطوارئ": "دعم طبي على مدار 24 ساعة"
        }
      },
      {
        type: "Feature",
        id: "animal-shop-cairo",
        geometry: {
          type: "Point",
          coordinates: [31.2450, 30.0410]
        },
        properties: {
          "الاسم (عربي)": "متجر كنز الحيوان والأغذية والألعاب",
          "Name (EN)": "Animal Treasure Pet Shop",
          "النوع": "متجر ومحل حيوانات أليفة وأغذية",
          "الدولة": "مصر",
          "المدينة": "القاهرة",
          "المنتجات": "رمل قطط صحي، دراي فود ممتاز، فيتامينات ومكملات غذائية للكلاب."
        }
      },
      {
        type: "Feature",
        id: "animal-vet-casablanca",
        geometry: {
          type: "Point",
          coordinates: [-7.5900, 33.5730]
        },
        properties: {
          "الاسم (عربي)": "عيادة الشفاء للطب البيطري (طبيب حيوانات)",
          "Name (EN)": "Al Shifa Veterinary Cabinets (Doctor)",
          "النوع": "طبيب وعيادة بيطرية للحيوانات الأليفة",
          "الدولة": "المغرب",
          "المدينة": "الدار البيضاء",
          "الخدمات البيطرية": "تطعيم الكلاب والقطط، عمليات تجميلية وجراحة الفم والأسنان."
        }
      },
      {
        type: "Feature",
        id: "animal-shop-casablanca",
        geometry: {
          type: "Point",
          coordinates: [-7.6110, 33.5850]
        },
        properties: {
          "الاسم (عربي)": "محل مستلزمات كلاب وقطط الوفاء والأليفة",
          "Name (EN)": "Al Wafaa Dog & Cat Pet Market (Shop)",
          "النوع": "متجر ومحل حيوانات أليفة وأغذية",
          "الدولة": "المغرب",
          "المدينة": "الدار البيضاء",
          "المميزات": "أجهزة إطعام أوتوماتيكية، أحواض سمك مجهزة، استشارات تربية مجانية."
        }
      },
      {
        type: "Feature",
        id: "animal-vet-amman",
        geometry: {
          type: "Point",
          coordinates: [35.9100, 31.9530]
        },
        properties: {
          "الاسم (عربي)": "عيادة عمان لرعاية الحيوان والطيور (طبيب بيطري)",
          "Name (EN)": "Amman Animal & Bird Clinic (Doctor)",
          "النوع": "طبيب وعيادة بيطرية للحيوانات الأليفة",
          "الدولة": "الأردن",
          "المدينة": "عمان",
          "الخدمات": "كشف عام، تصوير إشعاعي، وقاية ومكافحة الطفيليات والحشرات للأرانب والهامستر للحيوانات."
        }
      },
      {
        type: "Feature",
        id: "animal-shop-amman",
        geometry: {
          type: "Point",
          coordinates: [35.8850, 31.9720]
        },
        properties: {
          "الاسم (عربي)": "متجر طيور الحب وببغاء الزينة وأغذيتها",
          "Name (EN)": "Love Birds & Parrot Ornament Store & Supplies",
          "النوع": "متجر ومحل حيوانات أليفة وأغذية",
          "الدولة": "الأردن",
          "المدينة": "عمان",
          "المنتجات": "بذور طيور مدعمة بالفيتامينات، أقفاص حديدية كبرى، ألعاب تفاعلية للببغاء."
        }
      },
      {
        type: "Feature",
        id: "animal-vet-dubai",
        geometry: {
          type: "Point",
          coordinates: [55.2800, 25.2100]
        },
        properties: {
          "الاسم (عربي)": "مستشفى الجميرا البيطري المتقدم للحيوانات الأليفة",
          "Name (EN)": "Jumeirah Veterinary Hospital (Doctor)",
          "النوع": "طبيب وعيادة بيطرية للحيوانات الأليفة",
          "الدولة": "الإمارات العربية المتحدة",
          "المدينة": "دبي",
          "المميزات": "أحدث تقنيات التشخيص، رعاية وإقامة فندقية للحيوانات، رعاية يومية صحية كاملة."
        }
      }
    ]
  }
};

export const allPresets = [
  animalLocationsPreset,
  worldCapitalsPreset,
  worldWondersPreset,
  globalRiversPreset,
  customRegionsPreset
];
