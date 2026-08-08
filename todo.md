# PulseGuard — Project TODO

## Design system & foundation
- [x] Dark cyberpunk theme: near-black background, neon green/cyan/red accent system, Google Fonts (Orbitron + Inter/JetBrains Mono)
- [x] Global index.css with neon glow utilities, particle/pulse background animations, Framer Motion setup
- [x] Route structure: / (landing), /monitor, /analyze, /demo, /dashboard — data policy delivered as a dialog accessible from every analysis screen (Monitor, Analyze, Demo) instead of a separate /privacy route

## Backend
- [x] Database schema: sessions, alerts, uploads, threat events tables
- [x] Backend analysis engine: audio/video/linguistic signal scoring + composite risk fusion (Low/Elevated/High bands)
- [x] High-risk linguistic phrase detection (urgency, secrecy, authority, financial-action categories)
- [x] Upload analysis endpoint using LLM: deepfake risk report with per-signal scores + plain-language explanation
- [x] tRPC procedures: sessions start/finish/list, alerts list/verify, threat feed, uploads.analyze, demo.scenarios, session stats aggregates

## Landing page (animated)
- [x] Animated hero with mission statement, pulse/particle background effects
- [x] Live threat statistics section (PRD-sourced figures: $893.35M GBI 2025, $40B projected GenAI fraud 2027, ~55% human detection accuracy, $25.5M Ansp fraud)
- [x] Competitive differentiators section
- [x] Prominent CTA to enter demo
- [x] Framer Motion page entrance animations

## Live Call Monitor
- [x] Real-time ambient trust indicator (pulsing green/yellow/red badge)
- [x] Animated risk meter
- [x] Simulated audio/video/linguistic score streams updating every 1–2s (client-side simulation driven by backend scenario definitions)
- [x] Three signal lanes as animated progress bars with confidence bands (Low/Elevated/High), never raw percentages in primary UI
- [x] Audio waveform visualizer implemented with a real <canvas> element
- [x] "Analysis Active" indicator always visible

## Hard-stop intervention
- [x] Intervention modal fires only when composite High AND high-risk phrase detected
- [x] Copy says "verify before you act", never "this is fake"
- [x] Plain-language explanation + one clear next-action button

## Upload & Analyze
- [x] Drag-and-drop audio/video file upload to S3
- [x] LLM-based deepfake risk analysis of uploaded file
- [x] Structured post-call report: per-signal scores + plain-language explanation
- [x] "Analysis Active" indicator + data policy modal on this screen

## Curated Demo Mode
- [x] Scenario A: genuine call (indicator stays green, no interruption)
- [x] Scenario B: deepfake + urgent financial ask (escalation green→yellow→red, intervention modal fires)
- [x] Scenario C: resolution (verify step completes, loop closed)
- [x] Fully scripted client-side driver — no live network/mic dependency at judging time

## Threat intelligence panel
- [x] Real-time scrolling feed of detected high-risk phrases tagged by category
- [x] Animated entry transitions

## Privacy & consent
- [x] "Analysis Active" indicator verified present on Monitor, Analyze, and Demo
- [x] Opt-in toggle for session saving (default off — transient processing)
- [x] Data policy modal accessible from every analysis screen
- [x] No UI copy asserts binary certainty anywhere

## Testing & delivery
- [x] Vitest specs for fusion engine, phrase detection, and tRPC procedures
- [x] Final visual verification via screenshots, refine animations
- [x] Checkpoint saved and delivered to the user
