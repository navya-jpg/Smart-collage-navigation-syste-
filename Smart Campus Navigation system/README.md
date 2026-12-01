# Smart Campus Navigator – Shortest Path Finder

A browser app that models a campus as a weighted graph and finds the shortest walking route with Dijkstra's algorithm.

## Run locally
No installation, server or API key needed. Open `index.html` in any modern browser (or run `python3 -m http.server` in this folder and visit http://localhost:8000).

## Files
- `index.html` – dashboard layout
- `style.css` – light blue/green theme, responsive
- `script.js` – graph data, Dijkstra, UI logic (commented)

## Technologies
HTML5, CSS3, vanilla JavaScript, SVG for the map.

## Graph representation
- **Nodes** (`nodes` array): id, name, map position.
- **Edges** (`edges` array): two node ids, length in metres, and an `open` flag. Pathways are undirected.
- To extend the campus, add entries to these arrays; dropdowns, map, closure controls and algorithm table update automatically.

## Dijkstra's algorithm
1. Distance to the start is 0; all others are infinity.
2. Visit the unvisited node with the smallest distance.
3. For each open pathway from it, update a neighbour if the route through this node is shorter, and remember where it came from.
4. Stop when the destination is visited (or nothing reachable remains), then trace the "came from" links back to the start.

Closed pathways are skipped, so closures change the result. If the destination is unreachable the app says so. Sample check: Main Gate → MCA Block → Auditorium = 220 m (shortest), via Library = 240 m, via CSE Block = 260 m. All values are calculated from the graph, not hardcoded.

## Walking time
- Basic: `time = distance / speed` (default 1.4 m/s, adjustable).
- Smart estimate: `time = distance / (speed × congestion factor × condition factor)`. Congestion factors: Low 1.0, Medium 0.8, High 0.6. Condition factors: Good 1.0, Average 0.9, Poor 0.75.
- This is a simple, transparent formula. It is **not** machine learning: nothing is trained, and the factors are illustrative assumptions.
