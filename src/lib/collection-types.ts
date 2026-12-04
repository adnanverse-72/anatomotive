// The curated collection: individually researched models with photographs and cited figures.
export type Claim = "manufacturer-claimed" | "independently-tested" | "reported";

export interface Figure {
  value: number;
  unit: string;
  origin: "infobox" | "article text" | "research";
  quote: string; // the exact line or sentence the value was read from
  refs: string[]; // citations the source gives for it
  claim: Claim;
  note?: string;
  sourceUrl?: string; // set for figures added by direct research
  sourceTitle?: string;
}

export type FigureKey =
  | "powerKw" | "torqueNm" | "massKg" | "displacementCc" | "lengthMm" | "widthMm" | "heightMm" | "wheelbaseMm"
  | "topSpeedKmh" | "zeroTo100s" | "zeroTo60mphS" | "zeroTo200s";

export interface Evidence { quote: string; refs: string[] }
export interface Quote { section: string; text: string; refs: string[] }

export interface Photo {
  src: string; width: number; height: number; blur: string; view: string; caption: string;
  author: string; licence: string; licenceUrl?: string; filePage: string; lead: boolean; note: string;
  /** "render": an Anatomotive render of its own conceptual 3D model, never a photograph. Default: photo. */
  kind?: "photo" | "render";
}

export type CarCategory = "hypercar" | "supercar" | "grand-tourer" | "sports" | "luxury" | "performance" | "suv" | "electric";
export type CarStatus = "in production" | "discontinued" | "concept" | "upcoming" | "unconfirmed";

export interface Car {
  slug: string; name: string; marque: string; category: CarCategory; featured: boolean;
  article: { title: string; url: string; revid: number; revTimestamp: string; wikidata?: string };
  summary: string;
  production?: string; status: CarStatus; startYear?: number;
  bodyStyle?: string; layout?: string; class?: string; designer?: string; assembly?: string; predecessor?: string; successor?: string;
  engine: { config?: string; aspiration?: string; hybrid: boolean; electric: boolean; cylinders?: number; text?: string; refs: string[]; motorText?: string; batteryText?: string };
  transmission?: string; drivetrain?: "AWD" | "RWD" | "FWD";
  figures: Partial<Record<FigureKey, Figure>>;
  tested?: Partial<Record<FigureKey, Figure>>; // independently measured figures, kept apart from claims
  research?: { parent: string; token: string };
  architecture?: { carbonTub?: Evidence; frontMotor?: Evidence; midEngine?: Evidence }; // a derivative whose background text describes its model family
  texts: { power?: string; torque?: string; weight?: string };
  engineering: Quote[]; interior: Quote[]; history: Quote[];
  photos: Photo[];
  encyclopediaSlug?: string; // matching record in the wider encyclopedia, via Wikidata
}

export const CATEGORY_LABEL: Record<CarCategory, string> = {
  hypercar: "Hypercar", supercar: "Supercar", "grand-tourer": "Grand tourer", sports: "Sports car", luxury: "Luxury",
  performance: "Performance", suv: "Performance SUV", electric: "Electric",
};

export function fuelOf(c: Car): "Petrol" | "Diesel" | "Hybrid" | "Electric" | "Unconfirmed" {
  if (c.engine.electric) return "Electric";
  if (/diesel/i.test(c.engine.text ?? "")) return "Diesel";
  if (c.engine.hybrid) return "Hybrid";
  return c.engine.text ? "Petrol" : "Unconfirmed";
}
