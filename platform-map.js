// Interactive "platform map": the areas I work in, the tools behind them, and what each delivered.
(() => {
  const svgEl = document.getElementById("platform-map");
  const panel = document.getElementById("map-panel");
  if (!svgEl || !panel || !window.d3) return;

  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const repo = (name) => ({ name, url: `https://github.com/MuhFawad1/${name}` });

  const hubs = [
    { id: "llmops", label: "LLMOps & AI agents", short: "LLMOps",
      result: "LLM cost per request down 45%; agents that need human approval before any payment, with an audit trail for every step.",
      projects: [repo("agent-eval-harness"), repo("llm-gateway")] },
    { id: "mlops", label: "MLOps", short: "MLOps",
      result: "Model release cycles cut from weeks to days for 10+ ML teams, with full lineage for auditors.",
      projects: [repo("mlops-platform")] },
    { id: "finops", label: "FinOps & GPU cost", short: "FinOps",
      result: "About $2M a year (35%) cut from cloud spend; GPU training spend down 40%.",
      projects: [repo("llm-gateway")] },
    { id: "platform", label: "Platform engineering", short: "Platform",
      result: "A platform for 176 applications at 99.99% uptime; new environments set up 50% faster.",
      projects: [repo("mlops-platform")] },
    { id: "sre", label: "SRE & observability", short: "SRE",
      result: "MTTR down 40% with SLOs, error budgets and 50+ runbooks.",
      projects: [repo("monitoring-observability-stack")] },
    { id: "devsecops", label: "DevSecOps", short: "DevSecOps",
      result: "Pipeline gates that block 95%+ of high-severity vulnerabilities before production; signed images and SBOMs.",
      projects: [repo("mlops-platform"), repo("llm-gateway")] },
    { id: "cloud", label: "Multi-cloud", short: "Cloud",
      result: "Architect-certified on AWS, Google Cloud and Azure; 50+ services migrated to Kubernetes with zero downtime.",
      projects: [repo("mlops-platform")] },
  ];

  const tools = [
    ["Kubernetes", ["platform", "mlops", "llmops", "sre", "cloud"]],
    ["Terraform", ["platform", "finops", "devsecops", "cloud"]],
    ["Helm", ["platform"]], ["Istio", ["platform", "mlops"]],
    ["Argo CD", ["platform", "devsecops"]], ["GitHub Actions", ["platform", "devsecops"]],
    ["Harness", ["platform"]],
    ["Kubeflow", ["mlops"]], ["MLflow", ["mlops"]], ["Ray", ["mlops"]], ["Databricks", ["mlops"]],
    ["KServe", ["mlops", "llmops"]], ["Triton", ["mlops", "llmops"]],
    ["vLLM", ["llmops", "finops"]], ["MCP", ["llmops"]], ["LangChain", ["llmops"]],
    ["Langfuse", ["llmops", "sre"]], ["Evals in CI", ["llmops", "devsecops"]],
    ["Model routing", ["llmops", "finops"]], ["Token budgets", ["llmops", "finops"]],
    ["GPU right-sizing", ["finops", "mlops"]], ["Spot & scale-to-zero", ["finops"]],
    ["Prometheus", ["sre", "finops"]], ["Grafana", ["sre"]], ["OpenTelemetry", ["sre", "llmops"]],
    ["Datadog", ["sre"]], ["Dynatrace", ["sre"]], ["ELK", ["sre"]],
    ["OPA Gatekeeper", ["devsecops", "platform"]], ["Trivy", ["devsecops"]],
    ["Signed images & SBOM", ["devsecops"]],
    ["GCP", ["cloud"]], ["AWS", ["cloud"]], ["Azure", ["cloud"]], ["On-prem", ["cloud"]],
  ].map(([label, hubIds]) => ({ id: `t-${label}`, label, hubIds, type: "tool" }));

  const nodes = [...hubs.map((h) => ({ ...h, type: "hub" })), ...tools];
  const links = tools.flatMap((t) => t.hubIds.map((h) => ({ source: h, target: t.id })));
  const hubById = new Map(hubs.map((h) => [h.id, h]));

  const svg = d3.select(svgEl);
  let width = 0;
  let height = 0;
  let compact = false;
  const measure = () => {
    width = svgEl.clientWidth || 640;
    height = svgEl.clientHeight || 520;
    compact = width < 640;
    svg.attr("viewBox", [0, 0, width, height]).classed("compact", compact);
  };
  measure();

  const linkSel = svg.append("g").attr("class", "map-links")
    .selectAll("line").data(links).join("line");

  const nodeSel = svg.append("g").selectAll("g").data(nodes).join("g")
    .attr("class", (d) => `map-node ${d.type}`)
    .attr("tabindex", (d) => (d.type === "hub" ? 0 : null))
    .attr("role", (d) => (d.type === "hub" ? "button" : null))
    .attr("aria-label", (d) => (d.type === "hub" ? `${d.label}: ${d.result}` : null));

  nodeSel.filter((d) => d.type === "hub").append("circle").attr("class", "halo").attr("r", 22);
  nodeSel.append("circle").attr("class", "dot").attr("r", (d) => (d.type === "hub" ? 13 : 5));
  nodeSel.append("text")
    .attr("text-anchor", "middle")
    .attr("y", (d) => (d.type === "hub" ? 32 : 17))
    .text((d) => d.label);
  const applyLabels = () => {
    nodeSel.filter((d) => d.type === "hub").select("text").text((d) => (compact ? d.short : d.label));
  };
  applyLabels();

  // Areas sit on a fixed ring; tools settle between the areas they belong to.
  const placeHubs = () => {
    const cx = width / 2;
    const cy = height / 2 - 6;
    const rx = Math.max(120, width * 0.37);
    const ry = Math.max(120, height * 0.38);
    hubs.forEach((h, i) => {
      const node = nodes[i];
      const a = -Math.PI / 2 + (i * 2 * Math.PI) / hubs.length;
      node.homeX = cx + rx * Math.cos(a);
      node.homeY = cy + ry * Math.sin(a);
      if (!node.dragged) { node.fx = node.homeX; node.fy = node.homeY; }
    });
  };
  placeHubs();
  // Start each tool between the areas it belongs to, so the layout settles quickly and stays readable.
  tools.forEach((t, i) => {
    const homes = t.hubIds.map((id) => nodes[hubs.findIndex((h) => h.id === id)]);
    const jitter = () => (Math.sin(i * 12.9898) * 43758.5453 % 1) * 30;
    t.x = d3.mean(homes, (h) => h.homeX) + jitter();
    t.y = d3.mean(homes, (h) => h.homeY) + jitter();
  });
  const labelRadius = (d) => {
    if (d.type === "hub") return compact ? 34 : 58;
    return compact ? 12 : Math.min(40, Math.max(15, d.label.length * 3.1));
  };

  const sim = d3.forceSimulation(nodes)
    .force("link", d3.forceLink(links).id((d) => d.id)
      .distance((l) => (l.target.hubIds.length > 1 ? 52 : 82)).strength(0.7))
    .force("charge", d3.forceManyBody().strength(-38))
    .force("collide", d3.forceCollide(labelRadius).strength(0.95).iterations(2));

  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const ticked = () => {
    for (const d of nodes) {
      const half = d.type === "hub" ? (compact ? 40 : 70) : labelRadius(d);
      d.x = clamp(d.x, half, width - half);
      d.y = clamp(d.y, 16, height - 36);
    }
    linkSel.attr("x1", (d) => d.source.x).attr("y1", (d) => d.source.y)
      .attr("x2", (d) => d.target.x).attr("y2", (d) => d.target.y);
    nodeSel.attr("transform", (d) => `translate(${d.x},${d.y})`);
  };
  sim.on("tick", ticked);
  if (reduceMotion) {
    sim.stop();
    for (let i = 0; i < 320; i += 1) sim.tick();
    ticked();
  }

  // Highlighting and the side panel.
  const esc = (s) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const showHub = (hub) => {
    const toolNames = tools.filter((t) => t.hubIds.includes(hub.id)).map((t) => t.label);
    panel.innerHTML = `
      <p class="map-kicker">Area</p>
      <h3>${esc(hub.label)}</h3>
      <p class="map-result">${esc(hub.result)}</p>
      <p class="map-kicker">Tools</p>
      <p class="map-tools">${toolNames.map((n) => `<span>${esc(n)}</span>`).join("")}</p>
      <p class="map-kicker">See it in code</p>
      <p class="map-projects">${hub.projects.map((p) => `<a href="${p.url}">${esc(p.name)}</a>`).join(" · ")}</p>`;
  };
  const showTool = (tool) => {
    const areas = tool.hubIds.map((id) => hubById.get(id).label);
    panel.innerHTML = `
      <p class="map-kicker">Tool</p>
      <h3>${esc(tool.label)}</h3>
      <p class="map-result">Used for ${esc(areas.join(", "))}.</p>
      <p class="map-hint">Hover an area to see what it delivered.</p>`;
  };
  const highlight = (d) => {
    const on = new Set([d.id]);
    if (d.type === "hub") tools.forEach((t) => t.hubIds.includes(d.id) && on.add(t.id));
    else d.hubIds.forEach((h) => on.add(h));
    nodeSel.classed("dim", (n) => !on.has(n.id)).classed("active", (n) => n.id === d.id);
    linkSel.classed("on", (l) => l.source.id === d.id || l.target.id === d.id)
      .classed("dim", (l) => !(l.source.id === d.id || l.target.id === d.id));
    if (d.type === "hub") showHub(d); else showTool(d);
  };

  // A gentle tour through the areas until the visitor interacts.
  let tourTimer = null;
  let tourIndex = 0;
  const stopTour = () => { if (tourTimer) { clearInterval(tourTimer); tourTimer = null; } };
  const nextStop = () => { highlight(nodes[tourIndex % hubs.length]); tourIndex += 1; };
  nextStop();
  if (!reduceMotion) tourTimer = setInterval(nextStop, 4200);

  nodeSel
    .on("mouseenter focus", (event, d) => { stopTour(); highlight(d); })
    .on("click", (event, d) => { stopTour(); highlight(d); })
    .on("keydown", (event, d) => {
      if (event.key === "Enter" || event.key === " ") { event.preventDefault(); stopTour(); highlight(d); }
    });

  nodeSel.call(d3.drag()
    .on("start", (event, d) => { stopTour(); if (!event.active && !reduceMotion) sim.alphaTarget(0.25).restart(); d.fx = d.x; d.fy = d.y; })
    .on("drag", (event, d) => { d.fx = event.x; d.fy = event.y; if (reduceMotion) { d.x = event.x; d.y = event.y; ticked(); } })
    .on("end", (event, d) => {
      if (!event.active) sim.alphaTarget(0);
      if (d.type === "hub") { d.dragged = true; } else { d.fx = null; d.fy = null; }
    }));

  new ResizeObserver(() => {
    const before = width;
    measure();
    if (Math.abs(before - width) > 4) {
      nodes.forEach((n) => { n.dragged = false; });
      applyLabels();
      sim.force("collide").radius(labelRadius);
      placeHubs();
      if (reduceMotion) { for (let i = 0; i < 200; i += 1) sim.tick(); ticked(); }
      else sim.alpha(0.4).restart();
    }
  }).observe(svgEl);
})();
