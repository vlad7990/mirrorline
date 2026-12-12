/**
 * The slop lexicon, ported from Uplika's `slop.json` (MIT, commit `0f5475e`).
 *
 * Generated from the upstream JSON and then left alone — it is data, and
 * hand-editing a generated table is how a port and the thing it was ported
 * from stop agreeing. See `./README.md` for attribution and boundaries.
 *
 * Nothing here is a rule about customers. It is a list of tells that a draft
 * was written by a model, for **our own editorial QA** before a person
 * publishes something. It never runs in the customer script path.
 *
 * ## One translation, and it is the only liberty taken
 *
 * Upstream's structure patterns are Python regexes carrying an inline flag
 * group — `(?i)`, `(?im)` or `(?m)` — which JavaScript has no equivalent for.
 * The group is lifted off the front of the pattern and carried beside it in
 * `flags`, so the expression is built with exactly the flags upstream asked
 * for. Nothing else about any pattern is edited.
 */

export interface InvisibleRule {
  /** The codepoint spec as upstream writes it, kept for the report line. */
  readonly cp: string
  readonly name: string
  readonly action: 'delete' | 'space'
  /** Single codepoint, or an inclusive range. */
  readonly from: number
  readonly to: number
}

export interface TypographicRule {
  readonly from: string
  readonly to: string
  readonly name: string
}

export interface LexicalRule {
  readonly find: string
  readonly replace: string
}

export interface StructureRule {
  readonly id: string
  readonly name: string
  /** Upstream's regex with its inline flag group removed. */
  readonly pattern: string
  /**
   * The flags that group carried, as JavaScript spells them.
   *
   * Upstream writes `(?i)`, `(?im)` and `(?m)`, which JavaScript has no inline
   * form for. The letters happen to mean the same thing in both, so they are
   * lifted out here rather than translated — and an empty string is a real
   * answer: three patterns carry no flags at all.
   */
  readonly flags: string
  /** What upstream suggests doing about it. Advice to a writer, never applied. */
  readonly fix: string
}

export const INVISIBLE: readonly InvisibleRule[] = [
  { cp: "U+200B", name: "ZERO WIDTH SPACE", action: "delete", from: 8203, to: 8203 },
  { cp: "U+200C", name: "ZERO WIDTH NON-JOINER", action: "delete", from: 8204, to: 8204 },
  { cp: "U+200D", name: "ZERO WIDTH JOINER", action: "delete", from: 8205, to: 8205 },
  { cp: "U+2060", name: "WORD JOINER", action: "delete", from: 8288, to: 8288 },
  { cp: "U+FEFF", name: "ZERO WIDTH NO-BREAK SPACE / BOM", action: "delete", from: 65279, to: 65279 },
  { cp: "U+00AD", name: "SOFT HYPHEN", action: "delete", from: 173, to: 173 },
  { cp: "U+180E", name: "MONGOLIAN VOWEL SEPARATOR", action: "delete", from: 6158, to: 6158 },
  { cp: "U+061C", name: "ARABIC LETTER MARK", action: "delete", from: 1564, to: 1564 },
  { cp: "U+200E", name: "LEFT-TO-RIGHT MARK", action: "delete", from: 8206, to: 8206 },
  { cp: "U+200F", name: "RIGHT-TO-LEFT MARK", action: "delete", from: 8207, to: 8207 },
  { cp: "U+E0000-U+E007F", name: "TAG CHARACTERS (invisible ASCII smuggling)", action: "delete", from: 917504, to: 917631 },
  { cp: "U+00A0", name: "NO-BREAK SPACE", action: "space", from: 160, to: 160 },
  { cp: "U+202F", name: "NARROW NO-BREAK SPACE", action: "space", from: 8239, to: 8239 },
  { cp: "U+2009", name: "THIN SPACE", action: "space", from: 8201, to: 8201 },
  { cp: "U+2007", name: "FIGURE SPACE", action: "space", from: 8199, to: 8199 },
  { cp: "U+2003", name: "EM SPACE", action: "space", from: 8195, to: 8195 },
  { cp: "U+2002", name: "EN SPACE", action: "space", from: 8194, to: 8194 },
  { cp: "U+2063", name: "INVISIBLE SEPARATOR", action: "delete", from: 8291, to: 8291 },
]

export const TYPOGRAPHIC: readonly TypographicRule[] = [
  { from: "—", to: ", ", name: "EM DASH" },
  { from: "–", to: "-", name: "EN DASH" },
  { from: "‘", to: "'", name: "LEFT SINGLE QUOTE" },
  { from: "’", to: "'", name: "RIGHT SINGLE QUOTE" },
  { from: "“", to: "\"", name: "LEFT DOUBLE QUOTE" },
  { from: "”", to: "\"", name: "RIGHT DOUBLE QUOTE" },
  { from: "…", to: "...", name: "HORIZONTAL ELLIPSIS" },
  { from: "′", to: "'", name: "PRIME" },
  { from: "·", to: "-", name: "MIDDLE DOT" },
  { from: "•", to: "-", name: "BULLET" },
  { from: "→", to: "->", name: "RIGHTWARDS ARROW" },
]

/** Phrases and words together; the port sorts by length so phrases win. */
export const LEXICAL: readonly LexicalRule[] = [
  { find: "in today's fast-paced world", replace: "right now" },
  { find: "in today's digital age", replace: "right now" },
  { find: "in the ever-evolving landscape of", replace: "in" },
  { find: "in the ever-changing world of", replace: "in" },
  { find: "let's face it", replace: "" },
  { find: "here's the thing", replace: "" },
  { find: "picture this", replace: "" },
  { find: "imagine a world where", replace: "imagine if" },
  { find: "it's no secret that", replace: "" },
  { find: "we've all been there", replace: "" },
  { find: "let that sink in", replace: "" },
  { find: "the choice is yours", replace: "" },
  { find: "food for thought", replace: "" },
  { find: "the future is here", replace: "" },
  { find: "what are your thoughts?", replace: "" },
  { find: "drop a comment below", replace: "" },
  { find: "at the end of the day", replace: "" },
  { find: "needle-moving", replace: "useful" },
  { find: "move the needle", replace: "make a difference" },
  { find: "a testament to", replace: "proof of" },
  { find: "had the opportunity to", replace: "got to" },
  { find: "i am excited to announce", replace: "" },
  { find: "i'm thrilled to share", replace: "" },
  { find: "i am humbled to", replace: "" },
  { find: "without further ado", replace: "" },
  { find: "buckle up", replace: "" },
  { find: "the harsh truth is", replace: "" },
  { find: "spoiler alert", replace: "" },
  { find: "read that again", replace: "" },
  { find: "you're welcome", replace: "" },
  { find: "save this for later", replace: "" },
  { find: "who's with me", replace: "" },
  { find: "stop scrolling", replace: "" },
  { find: "don't scroll past this", replace: "" },
  { find: "in this video i'm going to show you", replace: "" },
  { find: "in today's video", replace: "" },
  { find: "watch till the end", replace: "" },
  { find: "you won't believe", replace: "" },
  { find: "nobody is talking about this", replace: "few people do this" },
  { find: "no one is talking about this", replace: "few people do this" },
  { find: "this changed everything", replace: "this worked" },
  { find: "this is your sign to", replace: "" },
  { find: "little did i know", replace: "" },
  { find: "fast forward to today", replace: "now" },
  { find: "and just like that", replace: "" },
  { find: "the rest is history", replace: "" },
  { find: "run don't walk", replace: "" },
  { find: "trust me on this one", replace: "" },
  { find: "don't sleep on this", replace: "" },
  { find: "follow for more", replace: "" },
  { find: "hit follow for more", replace: "" },
  { find: "double tap if", replace: "" },
  { find: "tag someone who needs this", replace: "" },
  { find: "let me know in the comments", replace: "" },
  { find: "share this with someone who needs it", replace: "" },
  { find: "the algorithm loves", replace: "Instagram pushes" },
  { find: "beat the algorithm", replace: "get reach" },
  { find: "go viral overnight", replace: "get reach" },
  { find: "delve into", replace: "look at" },
  { find: "delve", replace: "look" },
  { find: "dive deep into", replace: "get into" },
  { find: "deep dive", replace: "breakdown" },
  { find: "leverage", replace: "use" },
  { find: "leveraging", replace: "using" },
  { find: "utilize", replace: "use" },
  { find: "utilizing", replace: "using" },
  { find: "harness", replace: "use" },
  { find: "embark on", replace: "start" },
  { find: "foster", replace: "build" },
  { find: "facilitate", replace: "help" },
  { find: "showcase", replace: "show" },
  { find: "unlock", replace: "get" },
  { find: "elevate", replace: "improve" },
  { find: "streamline", replace: "simplify" },
  { find: "spearhead", replace: "lead" },
  { find: "underscore", replace: "show" },
  { find: "underscores", replace: "shows" },
  { find: "cultivate", replace: "build" },
  { find: "amplify", replace: "boost" },
  { find: "curate", replace: "pick" },
  { find: "curated", replace: "picked" },
  { find: "empower", replace: "let" },
  { find: "revolutionize", replace: "change" },
  { find: "transformative", replace: "big" },
  { find: "robust", replace: "solid" },
  { find: "seamless", replace: "clean" },
  { find: "seamlessly", replace: "cleanly" },
  { find: "pivotal", replace: "key" },
  { find: "crucial", replace: "important" },
  { find: "vital", replace: "important" },
  { find: "comprehensive", replace: "complete" },
  { find: "cutting-edge", replace: "new" },
  { find: "game-changing", replace: "big" },
  { find: "game-changer", replace: "big deal" },
  { find: "groundbreaking", replace: "new" },
  { find: "unparalleled", replace: "unmatched" },
  { find: "invaluable", replace: "useful" },
  { find: "meticulous", replace: "careful" },
  { find: "meticulously", replace: "carefully" },
  { find: "myriad of", replace: "many" },
  { find: "myriad", replace: "many" },
  { find: "multifaceted", replace: "complicated" },
  { find: "holistic", replace: "whole" },
  { find: "bespoke", replace: "custom" },
  { find: "innovative", replace: "new" },
  { find: "profound", replace: "big" },
  { find: "remarkable", replace: "notable" },
  { find: "compelling", replace: "convincing" },
  { find: "tapestry", replace: "mix" },
  { find: "realm", replace: "world" },
  { find: "landscape", replace: "market" },
  { find: "journey", replace: "process" },
  { find: "testament to", replace: "proof of" },
  { find: "cornerstone", replace: "base" },
  { find: "beacon", replace: "signal" },
  { find: "paradigm", replace: "model" },
  { find: "synergy", replace: "overlap" },
  { find: "ecosystem", replace: "system" },
  { find: "treasure trove", replace: "pile" },
  { find: "plethora of", replace: "lots of" },
  { find: "plethora", replace: "lots" },
  { find: "arsenal", replace: "set" },
  { find: "north star", replace: "goal" },
  { find: "moreover", replace: "also" },
  { find: "furthermore", replace: "also" },
  { find: "additionally", replace: "also" },
  { find: "nevertheless", replace: "still" },
  { find: "consequently", replace: "so" },
  { find: "thus", replace: "so" },
  { find: "hence", replace: "so" },
  { find: "notably", replace: "" },
  { find: "importantly", replace: "" },
  { find: "ultimately", replace: "in the end" },
  { find: "in essence", replace: "basically" },
  { find: "in conclusion", replace: "so" },
  { find: "when it comes to", replace: "with" },
  { find: "in order to", replace: "to" },
  { find: "a wide range of", replace: "many" },
  { find: "it is worth noting that", replace: "note that" },
  { find: "supercharge", replace: "speed up" },
  { find: "skyrocket", replace: "raise" },
  { find: "unleash", replace: "release" },
  { find: "effortlessly", replace: "easily" },
  { find: "captivating", replace: "interesting" },
  { find: "stunning", replace: "good" },
  { find: "breathtaking", replace: "striking" },
  { find: "iconic", replace: "known" },
  { find: "must-have", replace: "worth having" },
  { find: "no-brainer", replace: "obvious" },
  { find: "hidden gem", replace: "good one" },
  { find: "secret sauce", replace: "the actual method" },
  { find: "ultimate guide", replace: "guide" },
  { find: "level up", replace: "improve" },
  { find: "hack", replace: "trick" },
]

/**
 * Structural tells, REPORTED and never rewritten.
 *
 * Upstream is explicit about why, and the port keeps it: rewriting a
 * sentence’s shape needs judgement, so it is the writer’s job and not a
 * regular expression’s.
 */
export const STRUCTURES: readonly StructureRule[] = [
  { id: "not-just", name: "\"It's not just X, it's Y\"", pattern: "\\bit'?s not (?:just|only) [^.!?\\n]{2,60}[,.] it'?s\\b", flags: "i", fix: "Say the one thing you actually mean. Delete the setup half." },
  { id: "not-only", name: "\"Not only X but also Y\"", pattern: "\\bnot only\\b[^.!?\\n]{2,80}\\bbut also\\b", flags: "i", fix: "Split into two sentences, or drop the weaker half." },
  { id: "isnt-about", name: "\"It isn't about X. It's about Y.\"", pattern: "\\b(?:this|it) is(?:n'?t| not) about [^.!?\\n]{2,60}[.!] it'?s about\\b", flags: "i", fix: "Lead with Y. The reversal is the tell." },
  { id: "the-result", name: "One-word rhetorical question line", pattern: "^\\s*(?:the result|the best part|the kicker|the catch)\\?\\s*$", flags: "i", fix: "Answer it inline instead of staging a reveal." },
  { id: "heres-what", name: "\"Here's what I learned\"", pattern: "\\bhere'?s what (?:i|we) learned\\b", flags: "i", fix: "State the lesson. Skip the announcement." },
  { id: "triad", name: "Rule-of-three triad", pattern: "\\b\\w+, \\w+, and \\w+\\.", flags: "i", fix: "Two items or four. Three is the model's default rhythm." },
  { id: "rocket", name: "Rocket / fire / bulb / sparkle / dart emoji", pattern: "[\\U0001F680\\U0001F525\\U0001F4A1\\u2728\\U0001F3AF]", flags: "", fix: "One emoji max, and not one of these five." },
  { id: "hashtag-wall", name: "Hashtag wall (5+)", pattern: "(?:#\\w+[ \\t]*){5,}", flags: "", fix: "Three hashtags. LinkedIn stopped rewarding the wall." },
  { id: "as-an-ai", name: "Model self-reference", pattern: "\\bas an ai\\b|\\bas a language model\\b", flags: "i", fix: "Delete the sentence." },
  { id: "in-summary", name: "Essay-closer opener", pattern: "^\\s*(?:in summary|to summarize|in conclusion)\\b", flags: "i", fix: "A post does not need a conclusion paragraph." },
  { id: "engagement-bait", name: "Reflex engagement bait", pattern: "\\b(?:agree\\?|thoughts\\?|who else\\b|am i wrong\\?)\\s*$", flags: "i", fix: "Ask a question only you could ask, about the specific thing above it." },
  { id: "stop-scroll", name: "\"Stop scrolling\" opener", pattern: "^\\s*(?:stop scrolling|don'?t scroll|wait[,.]? don'?t scroll)\\b", flags: "im", fix: "The scroll-stop has to be the claim itself. Asking for attention is the tell that you have not earned it." },
  { id: "in-this-video", name: "Video preamble (\"in this video I'm going to show you\")", pattern: "\\b(?:in (?:this|today'?s) (?:video|reel|post)|today i'?m going to show you|i'?m going to (?:show|teach) you how)\\b", flags: "i", fix: "Delete it and start at the payoff. The first two seconds decide the whole reel." },
  { id: "emoji-bullets", name: "Emoji bullet list", pattern: "^\\s*[\\U0001F300-\\U0001FAFF✅➡⬅✔✨]\\s*\\S", flags: "m", fix: "Use a hyphen or a line break. Emoji bullets are the single most template-looking thing in a caption." },
  { id: "caps-shout", name: "Three or more shouted words in a row", pattern: "\\b[A-Z]{3,}\\b(?:\\s+\\b[A-Z]{3,}\\b){2,}", flags: "", fix: "Caps are a volume knob, not a highlighter. One word, at most." },
  { id: "follow-bait", name: "Reflex follow or tag bait", pattern: "\\b(?:follow for more|tag someone who|double tap if|share this if|comment below if)\\b", flags: "i", fix: "Ask for the one action this post actually earns. The generic ask trains the audience to ignore every ask." },
]
