export type CategoryFace =
  | "editorial"
  | "orbit"
  | "index"
  | "quote"
  | "terminal"
  | "starmap"
  | "specimen"
  | "network"
  | "crowd"
  | "bars"
  | "contour"
  | "eclipse"
  | "script";

export type Category = {
  slug: string;
  name: string;
  kicker: string;
  blurb: string;
  tagline: string;
  face: CategoryFace;
  background: string;
  foreground: string;
  accent: string;
  exampleLabel?: string;
};

export const CATEGORIES: Category[] = [
  {
    slug: "ai",
    name: "AI",
    kicker: "Machines, minds, and the space between",
    blurb:
      "From perceptrons and Turing's question to transformers, agents and alignment.",
    tagline: "How machines learn",
    face: "network",
    background: "#8be9fd",
    foreground: "#061417",
    accent: "#0a6c7d",
  },
  {
    slug: "developer",
    name: "Developer",
    kicker: "Build, ship, learn",
    blurb:
      "Framework releases, language changes and sharp essays from the people building software.",
    tagline: "Ship, learn, repeat",
    face: "terminal",
    background: "#141a2e",
    foreground: "#e7ecff",
    accent: "#93a6ff",
  },
  {
    slug: "ycombinator",
    name: "Y Combinator",
    kicker: "The front page, daily",
    blurb:
      "Hacker News stories, launches and arguments, filed in the order the room upvoted them.",
    tagline: "What the room is reading",
    face: "terminal",
    background: "#ff6600",
    foreground: "#1d0d02",
    accent: "#5c2400",
  },
  {
    slug: "odia",
    name: "ଓଡ଼ିଆ",
    kicker: "କବିତା · ଗଳ୍ପ · ସମ୍ବାଦ",
    blurb: "ଓଡ଼ିଆ କବିତା, ଗଳ୍ପ ଓ ସମ୍ବାଦ — ସବୁ କିଛି ଓଡ଼ିଆରେ।",
    tagline: "ଓଡ଼ିଆରେ ପଢ଼ନ୍ତୁ",
    face: "script",
    background: "#f1e3c8",
    foreground: "#241408",
    accent: "#b23a1f",
    exampleLabel: "ଓଡ଼ିଆ ପାଠ",
  },
  {
    slug: "psychology",
    name: "Psychology",
    kicker: "The mind, quietly at work",
    blurb: "Biases, illusions and the small machinery behind ordinary choices.",
    tagline: "Why we do what we do",
    face: "editorial",
    background: "#f3c64b",
    foreground: "#1d1608",
    accent: "#7a3b12",
  },
  {
    slug: "science",
    name: "Science",
    kicker: "Curiosity, tested",
    blurb: "Experiments and effects that make the everyday world stranger.",
    tagline: "Question everything",
    face: "orbit",
    background: "#2c4bff",
    foreground: "#f7f3ea",
    accent: "#afc2ff",
  },
  {
    slug: "history",
    name: "History",
    kicker: "The past, still in the room",
    blurb: "Forgotten machinery, unlikely turning points and old consequences.",
    tagline: "How we got here",
    face: "index",
    background: "#d24b2a",
    foreground: "#fff4e8",
    accent: "#ffd2b8",
  },
  {
    slug: "philosophy",
    name: "Philosophy",
    kicker: "Thinking about thinking",
    blurb: "Thought experiments that leave a useful dent in your assumptions.",
    tagline: "Stay with the question",
    face: "quote",
    background: "#c8b3f1",
    foreground: "#231936",
    accent: "#5a3e8a",
  },
  {
    slug: "technology",
    name: "Technology",
    kicker: "Tools that rewired us",
    blurb: "The inventions, standards and accidents beneath modern life.",
    tagline: "Look under the hood",
    face: "terminal",
    background: "#0e1b13",
    foreground: "#c6ff5e",
    accent: "#c6ff5e",
  },
  {
    slug: "space",
    name: "Space",
    kicker: "Far away, very close",
    blurb: "Voyagers, magnetars and the quiet violence of the cosmos.",
    tagline: "Look up, then keep looking",
    face: "starmap",
    background: "#111322",
    foreground: "#f4ead5",
    accent: "#d7b26a",
  },
  {
    slug: "biology",
    name: "Biology",
    kicker: "Life finds a way",
    blurb: "Tiny survivors, strange symbioses and bodies that refuse to behave.",
    tagline: "Alive in unexpected places",
    face: "specimen",
    background: "#1e6e4a",
    foreground: "#eaf7e5",
    accent: "#a6d9a4",
  },
  {
    slug: "neuroscience",
    name: "Neuroscience",
    kicker: "The brain, observed",
    blurb: "Maps, misfires and the wetware that makes experience possible.",
    tagline: "You are the weather",
    face: "network",
    background: "#e85276",
    foreground: "#2b0b13",
    accent: "#7b1230",
  },
  {
    slug: "human-behaviour",
    name: "Human Behaviour",
    kicker: "Us, in groups",
    blurb: "The unwritten rules that shape crowds, friendships and queues.",
    tagline: "Nobody acts alone",
    face: "crowd",
    background: "#f09a35",
    foreground: "#241405",
    accent: "#7a3c09",
  },
  {
    slug: "economics",
    name: "Economics",
    kicker: "Incentives, everywhere",
    blurb: "Prices, paradoxes and the hidden arithmetic of daily decisions.",
    tagline: "Follow the incentive",
    face: "bars",
    background: "#c2ce45",
    foreground: "#1a1d05",
    accent: "#5a6315",
  },
  {
    slug: "geography",
    name: "Geography",
    kicker: "The ground beneath",
    blurb: "Impossible places, moving borders and landscapes with a memory.",
    tagline: "Every map tells a story",
    face: "contour",
    background: "#0c7c84",
    foreground: "#e8fbfa",
    accent: "#8fe0da",
  },
  {
    slug: "mysteries",
    name: "Mysteries",
    kicker: "Not everything is settled",
    blurb: "Signals, disappearances and puzzles that still keep their secrets.",
    tagline: "Leave a little unexplained",
    face: "eclipse",
    background: "#17141d",
    foreground: "#e9c46a",
    accent: "#e9c46a",
  },
  {
    slug: "ascii-art",
    name: "ASCII Art",
    kicker: "Photos, retyped in characters",
    blurb: "Photographs from the archive, redrawn in monospace ink.",
    tagline: "Ink made of characters",
    face: "terminal",
    background: "#0a0d0a",
    foreground: "#e6f2d8",
    accent: "#9cff57",
    exampleLabel: "Characters",
  },
];

export const CATEGORY_BY_SLUG = new Map(CATEGORIES.map((c) => [c.slug, c]));

export function categoryName(slug: string) {
  return CATEGORY_BY_SLUG.get(slug)?.name ?? slug;
}
