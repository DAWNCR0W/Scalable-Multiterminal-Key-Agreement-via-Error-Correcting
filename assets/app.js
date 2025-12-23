// ---------- Helpers ----------
function log2(x){ return Math.log(x)/Math.log(2); } // UI에서는 bits로 보여주기 위해 log2 사용
function clamp(v, lo, hi){ return Math.max(lo, Math.min(hi, v)); }

function renderMath(){
  if (window.renderMathInElement){
    renderMathInElement(document.body, {
      delimiters: [
        {left: "$$", right: "$$", display: true},
        {left: "$", right: "$", display: false},
      ]
    });
  }
  document.querySelectorAll(".formula").forEach(el=>{
    const tex = el.getAttribute("data-tex");
    if(!tex) return;
    el.innerHTML = "";
    if (window.katex) katex.render(tex, el, {throwOnError:false});
  });
}

// ---------- Network Diagram (Fig.1-style) ----------
function drawNetwork(){
  const svg = d3.select("#netSvg");
  svg.selectAll("*").remove();

  const W = 520, H = 320;
  const center = {x: W*0.55, y: H*0.52};

  const nodes = [
    {id:"Z1", x:center.x, y:center.y-92},
    {id:"Z2", x:center.x+92, y:center.y},
    {id:"Z3", x:center.x, y:center.y+92},
    {id:"Z4", x:center.x-92, y:center.y},
  ];

  // public discussion "cloud"
  svg.append("ellipse")
    .attr("cx", center.x).attr("cy", center.y)
    .attr("rx", 120).attr("ry", 78)
    .attr("fill", "rgba(255,255,255,0.02)")
    .attr("stroke", "rgba(125,211,252,0.25)")
    .attr("stroke-dasharray", "6 6");

  svg.append("text")
    .attr("x", center.x).attr("y", center.y+5)
    .attr("text-anchor","middle")
    .attr("fill","rgba(155,176,200,0.95)")
    .attr("font-size", 12)
    .text("Public discussion");

  // eavesdropper
  const e = {x: 70, y: 55};
  svg.append("rect")
    .attr("x", e.x-52).attr("y", e.y-18)
    .attr("width", 104).attr("height", 36)
    .attr("rx", 12)
    .attr("fill","rgba(255,255,255,0.03)")
    .attr("stroke","rgba(239,68,68,0.35)");
  svg.append("text")
    .attr("x", e.x).attr("y", e.y+4)
    .attr("text-anchor","middle")
    .attr("fill","rgba(239,68,68,0.85)")
    .attr("font-size", 12)
    .text("Eavesdropper");

  // dashed "listening" links
  nodes.forEach(n=>{
    svg.append("line")
      .attr("x1", e.x+55).attr("y1", e.y+10)
      .attr("x2", n.x-18).attr("y2", n.y-18)
      .attr("stroke","rgba(239,68,68,0.25)")
      .attr("stroke-dasharray","4 6");
  });

  // bidirectional links among terminals
  const links = [
    ["Z1","Z2"],["Z2","Z3"],["Z3","Z4"],["Z4","Z1"]
  ];
  const byId = Object.fromEntries(nodes.map(n=>[n.id,n]));
  links.forEach(([a,b])=>{
    svg.append("line")
      .attr("x1", byId[a].x).attr("y1", byId[a].y)
      .attr("x2", byId[b].x).attr("y2", byId[b].y)
      .attr("stroke","rgba(125,211,252,0.25)");
  });

  // nodes
  svg.selectAll("circle.node")
    .data(nodes).enter()
    .append("circle")
    .attr("cx", d=>d.x).attr("cy", d=>d.y)
    .attr("r", 26)
    .attr("fill","rgba(255,255,255,0.04)")
    .attr("stroke","rgba(125,211,252,0.35)");

  svg.selectAll("text.nodeLabel")
    .data(nodes).enter()
    .append("text")
    .attr("x", d=>d.x).attr("y", d=>d.y+4)
    .attr("text-anchor","middle")
    .attr("fill","rgba(231,238,248,0.92)")
    .attr("font-size", 12)
    .text(d=>d.id);
}

// ---------- Algorithm Stepper ----------
const STEPS = [
  {
    title: "1) Dealer 준비",
    badge: "Setup",
    body: "Dealer terminal이 secret key K와 (n,k) MDS/RS 코드의 generator matrix G를 준비한다."
  },
  {
    title: "2) 인코딩 및 분배",
    badge: "Encode",
    body: "Dealer가 Z = K·G 를 계산하고, 각 terminal에 해당하는 codeword/share를 분배한다."
  },
  {
    title: "3) Public discussion",
    badge: "Transcript",
    body: "public discussion으로 정확히 (k−1)개의 distinct RS shares(또는 codewords)를 공개한다."
  },
  {
    title: "4) 복구",
    badge: "Recover",
    body: "각 terminal은 자신이 가진 정보와 transcript를 이용해 K를 계산(복구)한다."
  }
];

let stepIndex = 0;

function renderStepper(){
  const wrap = document.getElementById("steps");
  wrap.innerHTML = "";

  const s = STEPS[stepIndex];
  const el = document.createElement("div");
  el.className = "step";
  el.innerHTML = `
    <div class="title">
      <div><b>${s.title}</b></div>
      <div class="badge">${s.badge}</div>
    </div>
    <p class="small" style="margin:8px 0 0">${s.body}</p>
  `;
  wrap.appendChild(el);

  document.getElementById("stepIndicator").textContent =
    `${stepIndex+1} / ${STEPS.length}`;
  document.getElementById("prevBtn").disabled = stepIndex === 0;
  document.getElementById("nextBtn").disabled = stepIndex === STEPS.length-1;
}

// ---------- Security Toggle ----------
function updateSecurityBox(){
  const pub = document.getElementById("togglePublic").checked;
  const masked = document.getElementById("toggleMasked").checked;
  const mask = document.getElementById("toggleMask").checked;

  // 논문 Theorem 1 직관: eavesdropper는 transcript + (masked shares를 직접 못 풀도록) 설계.
  // UI상: mask(r_i)가 공개되지 않는 상태가 핵심.
  let msg = "";
  if (pub && masked && !mask){
    msg = "✅ 조건에 가깝습니다: rᵢ가 비공개인 한, 공개된 k−1 shares와 (eᵢ)의 결합이 secret s와 통계적으로 독립이 되도록 구성됩니다. (Theorem 1 요지)";
  } else if (mask){
    msg = "⚠️ 위험: rᵢ(마스크)가 노출되면 eᵢ에서 zᵢ가 드러나고, threshold가 깨질 수 있습니다.";
  } else if (!pub){
    msg = "ℹ️ transcript가 없으면 공통키 합의가 성립하기 어렵습니다(설정 자체가 달라짐).";
  } else {
    msg = "ℹ️ 상태를 Theorem 1 조건(마스크 비공개 + public transcript에 k−1 shares)으로 맞춰보세요.";
  }
  document.getElementById("securityResult").textContent = msg;
}

// ---------- Capacity Dashboard ----------
function calcNoHelperCapacity(n,k,q){
  // Theorem 2: (n-k)/(n-1) * log q  (논문은 log q; UI는 log2(q)로 bits 표시)
  if (n <= 1) return 0;
  return ((n-k)/(n-1)) * log2(q);
}

function calcHelperUpperBound(n,k,q,A,h){
  // Proposition 1: upper-bounded by log q when k <= h+1, else (n-k)/( |A|-1 ) log q
  // UI는 log2(q)로 표시
  if (A <= 1) return 0;
  if (k <= h+1) return log2(q);
  return ((n-k)/(A-1)) * log2(q);
}

function syncSliders(){
  const n = +document.getElementById("n").value;
  const kSlider = document.getElementById("k");
  kSlider.max = String(n-1);
  const k = clamp(+kSlider.value, 2, n-1);
  kSlider.value = String(k);

  const q = +document.getElementById("q").value;

  const ASlider = document.getElementById("A");
  ASlider.max = String(n);
  const A = clamp(+ASlider.value, 2, n);
  ASlider.value = String(A);

  const hSlider = document.getElementById("h");
  hSlider.max = String(n-2);
  const h = clamp(+hSlider.value, 0, n-2);
  hSlider.value = String(h);

  document.getElementById("nVal").textContent = n;
  document.getElementById("kVal").textContent = k;
  document.getElementById("qVal").textContent = q;
  document.getElementById("aVal").textContent = A;
  document.getElementById("hVal").textContent = h;

  const capNo = calcNoHelperCapacity(n,k,q);
  const capUb = calcHelperUpperBound(n,k,q,A,h);

  document.getElementById("capNoHelper").textContent = capNo.toFixed(4) + " bits/symbol";
  document.getElementById("capHelperUB").textContent = capUb.toFixed(4) + " bits/symbol";

  // 작은 q 경고(논문 Discussion의 요지 반영)
  let note = "";
  if (q <= 16) note = "⚠️ q가 작습니다: 논문은 field size가 작으면 brute force 위험이 커질 수 있음을 경고합니다.";
  else if (k >= n-1) note = "ℹ️ k가 n에 매우 가까우면 (n−k)가 작아져 용량이 급감합니다.";
  else note = "✅ 파라미터를 움직이며 (n,k,q,helpers)의 영향을 확인하세요.";
  document.getElementById("paramNote").textContent = note;

  drawCapacityChart(n, q);
}

function drawCapacityChart(n, q){
  // n, q 고정에서 k를 2..n-1로 변화시키며 no-helper capacity plot
  const svg = d3.select("#capChart");
  svg.selectAll("*").remove();
  const W = 640, H = 240, m = {l:48,r:16,t:16,b:36};

  const ks = d3.range(2, n);
  const data = ks.map(k=>({k, cap: calcNoHelperCapacity(n,k,q)}));

  const x = d3.scaleLinear().domain([2, n-1]).range([m.l, W-m.r]);
  const y = d3.scaleLinear().domain([0, d3.max(data,d=>d.cap)||1]).nice().range([H-m.b, m.t]);

  const line = d3.line()
    .x(d=>x(d.k))
    .y(d=>y(d.cap));

  svg.append("path")
    .attr("d", line(data))
    .attr("fill","none")
    .attr("stroke","rgba(125,211,252,0.7)")
    .attr("stroke-width", 2);

  svg.append("g")
    .attr("transform", `translate(0,${H-m.b})`)
    .call(d3.axisBottom(x).ticks(Math.min(10,n-2)).tickFormat(d3.format("d")))
    .selectAll("text").attr("fill","rgba(155,176,200,0.9)");
  svg.selectAll(".domain, .tick line").attr("stroke","rgba(31,42,58,1)");

  svg.append("g")
    .attr("transform", `translate(${m.l},0)`)
    .call(d3.axisLeft(y).ticks(5))
    .selectAll("text").attr("fill","rgba(155,176,200,0.9)");
  svg.selectAll(".domain, .tick line").attr("stroke","rgba(31,42,58,1)");

  svg.append("text")
    .attr("x", W/2).attr("y", H-10)
    .attr("text-anchor","middle")
    .attr("fill","rgba(155,176,200,0.85)")
    .attr("font-size", 12)
    .text("k (threshold)");

  svg.append("text")
    .attr("x", -(H/2)).attr("y", 14)
    .attr("transform","rotate(-90)")
    .attr("text-anchor","middle")
    .attr("fill","rgba(155,176,200,0.85)")
    .attr("font-size", 12)
    .text("Capacity (bits/symbol)");
}

// ---------- Init ----------
function init(){
  renderMath();
  drawNetwork();

  renderStepper();
  document.getElementById("prevBtn").addEventListener("click", ()=>{
    stepIndex = Math.max(0, stepIndex-1);
    renderStepper();
  });
  document.getElementById("nextBtn").addEventListener("click", ()=>{
    stepIndex = Math.min(STEPS.length-1, stepIndex+1);
    renderStepper();
  });

  ["togglePublic","toggleMasked","toggleMask"].forEach(id=>{
    document.getElementById(id).addEventListener("change", updateSecurityBox);
  });
  updateSecurityBox();

  ["n","k","q","A","h"].forEach(id=>{
    document.getElementById(id).addEventListener("input", syncSliders);
  });
  syncSliders();
}
window.addEventListener("DOMContentLoaded", init);
