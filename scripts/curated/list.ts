// The curated collection: hand-picked models with a dedicated English Wikipedia article.
// `article` is the research entry point; every figure we publish is traced back to the
// article revision and, where the article cites it, to the original (often manufacturer) source.
export interface CuratedEntry {
  slug: string;
  marque: string; // display marque
  article: string; // English Wikipedia article title
  name?: string; // display name when it differs from the article title
  category: "hypercar" | "supercar" | "grand-tourer" | "sports" | "luxury" | "performance" | "suv" | "electric";
  featured?: boolean;
  /** A specific variant researched directly from manufacturer sources. Its figures come only from
   * data/collection-overrides.json; the parent article supplies background text and photos that name the variant. */
  research?: { parent: string; token: string };
}

export const COLLECTION: CuratedEntry[] = [
  // Ferrari
  { slug: "ferrari-sf90-stradale", marque: "Ferrari", article: "Ferrari SF90 Stradale", category: "hypercar", featured: true },
  { slug: "ferrari-296-gtb", marque: "Ferrari", article: "Ferrari 296", name: "Ferrari 296 GTB", category: "supercar" },
  { slug: "ferrari-f80", marque: "Ferrari", article: "Ferrari F80", category: "hypercar", featured: true },
  { slug: "ferrari-812-superfast", marque: "Ferrari", article: "Ferrari 812 Superfast", category: "grand-tourer" },
  { slug: "ferrari-12cilindri", marque: "Ferrari", article: "Ferrari 12Cilindri", category: "grand-tourer" },
  { slug: "ferrari-laferrari", marque: "Ferrari", article: "LaFerrari", category: "hypercar" },
  { slug: "ferrari-enzo", marque: "Ferrari", article: "Enzo Ferrari (automobile)", name: "Ferrari Enzo", category: "hypercar" },
  { slug: "ferrari-f40", marque: "Ferrari", article: "Ferrari F40", category: "supercar" },
  { slug: "ferrari-purosangue", marque: "Ferrari", article: "Ferrari Purosangue", category: "suv" },
  { slug: "ferrari-roma", marque: "Ferrari", article: "Ferrari Roma", category: "grand-tourer" },
  // Lamborghini
  { slug: "lamborghini-revuelto", marque: "Lamborghini", article: "Lamborghini Revuelto", category: "hypercar", featured: true },
  { slug: "lamborghini-aventador", marque: "Lamborghini", article: "Lamborghini Aventador", category: "supercar" },
  { slug: "lamborghini-huracan", marque: "Lamborghini", article: "Lamborghini Huracán", category: "supercar" },
  { slug: "lamborghini-temerario", marque: "Lamborghini", article: "Lamborghini Temerario", category: "supercar" },
  { slug: "lamborghini-countach-lpi-800-4", marque: "Lamborghini", article: "Lamborghini Countach LPI 800-4", category: "hypercar" },
  { slug: "lamborghini-miura", marque: "Lamborghini", article: "Lamborghini Miura", category: "sports" },
  { slug: "lamborghini-urus", marque: "Lamborghini", article: "Lamborghini Urus", category: "suv" },
  // Bugatti
  { slug: "bugatti-chiron", marque: "Bugatti", article: "Bugatti Chiron", category: "hypercar", featured: true },
  { slug: "bugatti-tourbillon", marque: "Bugatti", article: "Bugatti Tourbillon", category: "hypercar" },
  { slug: "bugatti-divo", marque: "Bugatti", article: "Bugatti Divo", category: "hypercar" },
  { slug: "bugatti-bolide", marque: "Bugatti", article: "Bugatti Bolide", category: "hypercar" },
  { slug: "bugatti-veyron", marque: "Bugatti", article: "Bugatti Veyron", category: "hypercar" },
  { slug: "bugatti-eb110", marque: "Bugatti", article: "Bugatti EB 110", name: "Bugatti EB110", category: "supercar" },
  // McLaren
  { slug: "mclaren-p1", marque: "McLaren", article: "McLaren P1", category: "hypercar", featured: true },
  { slug: "mclaren-750s", marque: "McLaren", article: "McLaren 720S", name: "McLaren 750S", category: "supercar", research: { parent: "mclaren-750s", token: "750S" } },
  { slug: "mclaren-senna", marque: "McLaren", article: "McLaren Senna", category: "hypercar" },
  { slug: "mclaren-w1", marque: "McLaren", article: "McLaren W1", category: "hypercar" },
  { slug: "mclaren-f1", marque: "McLaren", article: "McLaren F1", category: "hypercar" },
  { slug: "mclaren-720s", marque: "McLaren", article: "McLaren 720S", category: "supercar" },
  { slug: "mclaren-artura", marque: "McLaren", article: "McLaren Artura", category: "supercar" },
  { slug: "mclaren-speedtail", marque: "McLaren", article: "McLaren Speedtail", category: "hypercar" },
  { slug: "ferrari-812-competizione", marque: "Ferrari", article: "Ferrari 812 Superfast", name: "Ferrari 812 Competizione", category: "supercar", research: { parent: "ferrari-812-superfast", token: "Competizione" } },
  { slug: "lamborghini-aventador-svj", marque: "Lamborghini", article: "Lamborghini Aventador", name: "Lamborghini Aventador SVJ", category: "supercar", research: { parent: "lamborghini-aventador", token: "SVJ" } },
  // Porsche
  { slug: "porsche-911-gt3-rs", marque: "Porsche", article: "Porsche 911 GT3", name: "Porsche 911 GT3 RS (992)", category: "sports", featured: true, research: { parent: "porsche-911-gt3", token: "GT3 RS" } },
  { slug: "porsche-taycan-turbo-gt", marque: "Porsche", article: "Porsche Taycan", name: "Porsche Taycan Turbo GT", category: "electric", research: { parent: "porsche-taycan", token: "Turbo GT" } },
  { slug: "porsche-918-spyder", marque: "Porsche", article: "Porsche 918 Spyder", category: "hypercar", featured: true },
  { slug: "porsche-911-gt3", marque: "Porsche", article: "Porsche 911 GT3", category: "sports" },
  { slug: "porsche-taycan", marque: "Porsche", article: "Porsche Taycan", category: "electric" },
  { slug: "porsche-carrera-gt", marque: "Porsche", article: "Porsche Carrera GT", category: "supercar" },
  { slug: "porsche-959", marque: "Porsche", article: "Porsche 959", category: "supercar" },
  { slug: "porsche-911-992", marque: "Porsche", article: "Porsche 911 (992)", category: "sports" },
  // Koenigsegg
  { slug: "koenigsegg-jesko", marque: "Koenigsegg", article: "Koenigsegg Jesko", category: "hypercar", featured: true },
  { slug: "koenigsegg-gemera", marque: "Koenigsegg", article: "Koenigsegg Gemera", category: "hypercar" },
  { slug: "koenigsegg-regera", marque: "Koenigsegg", article: "Koenigsegg Regera", category: "hypercar" },
  { slug: "koenigsegg-cc850", marque: "Koenigsegg", article: "Koenigsegg CC850", category: "hypercar" },
  { slug: "koenigsegg-agera", marque: "Koenigsegg", article: "Koenigsegg Agera", category: "hypercar" },
  // Pagani
  { slug: "pagani-zonda", marque: "Pagani", article: "Pagani Zonda", category: "hypercar" },
  { slug: "pagani-huayra", marque: "Pagani", article: "Pagani Huayra", category: "hypercar", featured: true },
  { slug: "pagani-utopia", marque: "Pagani", article: "Pagani Utopia", category: "hypercar" },
  // Aston Martin
  { slug: "aston-martin-valkyrie", marque: "Aston Martin", article: "Aston Martin Valkyrie", category: "hypercar", featured: true },
  { slug: "aston-martin-valhalla", marque: "Aston Martin", article: "Aston Martin Valhalla", category: "hypercar" },
  { slug: "aston-martin-db12", marque: "Aston Martin", article: "Aston Martin DB12", category: "grand-tourer" },
  { slug: "aston-martin-one-77", marque: "Aston Martin", article: "Aston Martin One-77", category: "hypercar" },
  { slug: "aston-martin-vantage", marque: "Aston Martin", article: "Aston Martin Vantage (2018)", name: "Aston Martin Vantage", category: "sports" },
  // Mercedes-Benz
  { slug: "mercedes-amg-one", marque: "Mercedes-Benz", article: "Mercedes-AMG One", category: "hypercar", featured: true },
  { slug: "mercedes-benz-sls-amg", marque: "Mercedes-Benz", article: "Mercedes-Benz SLS AMG", category: "supercar" },
  { slug: "mercedes-amg-gt", marque: "Mercedes-Benz", article: "Mercedes-AMG GT", category: "sports" },
  { slug: "mercedes-benz-slr-mclaren", marque: "Mercedes-Benz", article: "Mercedes-Benz SLR McLaren", category: "supercar" },
  { slug: "mercedes-benz-300-sl", marque: "Mercedes-Benz", article: "Mercedes-Benz 300 SL", category: "sports" },
  { slug: "mercedes-benz-s-class-w223", marque: "Mercedes-Benz", article: "Mercedes-Benz S-Class (W223)", name: "Mercedes-Benz S-Class (W223)", category: "luxury" },
  // BMW
  { slug: "bmw-m1", marque: "BMW", article: "BMW M1", category: "supercar" },
  { slug: "bmw-i8", marque: "BMW", article: "BMW i8", category: "sports" },
  { slug: "bmw-e9", marque: "BMW", article: "BMW E9", name: "BMW E9 coupé (2800 CS, 3.0 CS, 3.0 CSL)", category: "sports" },
  // Audi
  { slug: "audi-r8", marque: "Audi", article: "Audi R8", category: "supercar" },
  { slug: "audi-rs-6", marque: "Audi", article: "Audi RS 6", category: "performance" },
  { slug: "audi-e-tron-gt", marque: "Audi", article: "Audi e-tron GT", category: "electric" },
  { slug: "audi-quattro", marque: "Audi", article: "Audi Quattro", category: "sports" },
  // Rolls-Royce
  { slug: "rolls-royce-phantom-viii", marque: "Rolls-Royce", article: "Rolls-Royce Phantom VIII", category: "luxury" },
  { slug: "rolls-royce-spectre", marque: "Rolls-Royce", article: "Rolls-Royce Spectre", category: "electric" },
  { slug: "rolls-royce-cullinan", marque: "Rolls-Royce", article: "Rolls-Royce Cullinan", category: "suv" },
  { slug: "rolls-royce-ghost", marque: "Rolls-Royce", article: "Rolls-Royce Ghost", category: "luxury" },
  // Bentley
  { slug: "bentley-continental-gt", marque: "Bentley", article: "Bentley Continental GT", category: "grand-tourer" },
  { slug: "bentley-bentayga", marque: "Bentley", article: "Bentley Bentayga", category: "suv" },
  { slug: "bentley-mulsanne", marque: "Bentley", article: "Bentley Mulsanne (2010)", name: "Bentley Mulsanne", category: "luxury" },
  // Maserati
  { slug: "maserati-mc20", marque: "Maserati", article: "Maserati MC20", category: "supercar" },
  { slug: "maserati-mc12", marque: "Maserati", article: "Maserati MC12", category: "hypercar" },
  { slug: "maserati-granturismo", marque: "Maserati", article: "Maserati GranTurismo", category: "grand-tourer" },
  // Rimac
  { slug: "rimac-nevera", marque: "Rimac", article: "Rimac Nevera", category: "hypercar", featured: true },
  { slug: "rimac-concept-one", marque: "Rimac", article: "Rimac Concept One", category: "hypercar" },
  // Lotus
  { slug: "lotus-evija", marque: "Lotus", article: "Lotus Evija", category: "hypercar" },
  { slug: "lotus-emira", marque: "Lotus", article: "Lotus Emira", category: "sports" },
  { slug: "lotus-elise", marque: "Lotus", article: "Lotus Elise", category: "sports" },
  { slug: "lotus-esprit", marque: "Lotus", article: "Lotus Esprit", category: "sports" },
  { slug: "lotus-eletre", marque: "Lotus", article: "Lotus Eletre", category: "suv" },
  // Ford
  { slug: "ford-gt", marque: "Ford", article: "Ford GT", category: "supercar" },
  { slug: "ford-gt40", marque: "Ford", article: "Ford GT40", category: "sports" },
  { slug: "ford-mustang-s650", marque: "Ford", article: "Ford Mustang (seventh generation)", name: "Ford Mustang (seventh generation)", category: "performance" },
  // Chevrolet
  { slug: "chevrolet-corvette-c8", marque: "Chevrolet", article: "Chevrolet Corvette (C8)", name: "Chevrolet Corvette (C8)", category: "supercar" },
  { slug: "chevrolet-camaro-sixth", marque: "Chevrolet", article: "Chevrolet Camaro (sixth generation)", name: "Chevrolet Camaro (sixth generation)", category: "performance" },
  { slug: "chevrolet-corvette-c2", marque: "Chevrolet", article: "Chevrolet Corvette (C2)", name: "Chevrolet Corvette (C2)", category: "sports" },
  // Nissan
  { slug: "nissan-gt-r", marque: "Nissan", article: "Nissan GT-R", category: "supercar" },
  { slug: "nissan-skyline-gt-r", marque: "Nissan", article: "Nissan Skyline GT-R", category: "sports" },
  { slug: "nissan-z-rz34", marque: "Nissan", article: "Nissan Z (RZ34)", name: "Nissan Z (RZ34)", category: "sports" },
  // Toyota
  { slug: "toyota-gr-supra", marque: "Toyota", article: "Toyota Supra (J29/DB)", name: "Toyota GR Supra", category: "sports" },
  { slug: "toyota-2000gt", marque: "Toyota", article: "Toyota 2000GT", category: "sports" },
  { slug: "toyota-gr-yaris", marque: "Toyota", article: "Toyota GR Yaris", category: "performance" },
  // Lexus
  { slug: "lexus-lfa", marque: "Lexus", article: "Lexus LFA", category: "supercar", featured: true },
  { slug: "lexus-lc", marque: "Lexus", article: "Lexus LC", category: "grand-tourer" },
  // Dodge
  { slug: "dodge-viper", marque: "Dodge", article: "Dodge Viper", category: "sports" },
  { slug: "dodge-charger-2024", marque: "Dodge", article: "Dodge Charger (2024)", name: "Dodge Charger (2024)", category: "performance" },
  // Cadillac
  { slug: "cadillac-celestiq", marque: "Cadillac", article: "Cadillac Celestiq", category: "luxury" },
  { slug: "cadillac-escalade", marque: "Cadillac", article: "Cadillac Escalade", category: "suv" },
  { slug: "cadillac-ct5-v-blackwing", marque: "Cadillac", article: "Cadillac CT5", name: "Cadillac CT5-V Blackwing", category: "performance" },
  { slug: "cadillac-lyriq", marque: "Cadillac", article: "Cadillac Lyriq", category: "electric" },
];
