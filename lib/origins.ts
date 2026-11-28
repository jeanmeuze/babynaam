// Herkomst-labels (ook bruikbaar in de browser)
export const ORIGINS: Record<string, string> = {
  Vlaams: "Vlaams · Nederlands",
  Frans: "Frans",
  Engels: "Engels",
  Duits: "Duits",
  Noors: "Noors",
  Zweeds: "Zweeds",
  Deens: "Deens",
  Scandinavisch: "Scandinavisch",
  Fins: "Fins",
  IJslands: "IJslands",
  Keltisch: "Keltisch (Iers, Schots, Welsh)",
  Mythologisch: "Mythologisch",
  Latijn_Grieks: "Latijn · Grieks",
  Italiaans_Spaans: "Italiaans · Spaans · Portugees",
  Slavisch: "Slavisch",
  Hongaars_Baltisch: "Hongaars · Baltisch",
  Eigen: "Zelf toegevoegd",
};

export const originLabel = (key: string) => ORIGINS[key] ?? key;
