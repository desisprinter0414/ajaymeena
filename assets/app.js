/* Land listings front end. Data lives in data/index.json + data/cities/*.json */
(function () {
  "use strict";

  var ALL = [];
  var META = { generated: "", total: 0, cities: [] };
  var state = { q: "", district: "all", tehsil: "all", type: "all", seller: "all",
                areaMin: null, areaMax: null, price: "all", clearTitle: false, hideUnpriced: false,
                sort: "rate_asc", view: "cards" };
  var map = null, layer = null;

  var TYPE_CLASS = {
    "Agriculture Land": "agri",
    "Industrial Land": "indus",
    "Residential Plots": "resi",
    "Office & Showroom": "office",
    "Farmhouse & Estate": "farm"
  };
  var TYPE_LABEL = {
    "Agriculture Land": "agriculture land",
    "Industrial Land": "industrial land",
    "Residential Plots": "residential plot",
    "Office & Showroom": "office / showroom",
    "Farmhouse & Estate": "farmhouse / estate"
  };
  var SELLER_LABEL = { land_owner: "Land owner", broker: "Broker", builder: "Builder",
                       related_person: "Family / related", "": "Not stated" };
  var TYPE_COLOR = { "Agriculture Land": "#0f5d45", "Industrial Land": "#1f5f9e",
                     "Residential Plots": "#a8620a", "Office & Showroom": "#5b3fa8",
                     "Farmhouse & Estate": "#0d6b60" };

  var $ = function (s) { return document.querySelector(s); };
  var el = function (tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  };

  /* ---------- formatting ---------- */
  function money(v) {
    if (!v) return "Price on request";
    if (v >= 1e7) return "₹" + trim(v / 1e7) + " Cr";
    if (v >= 1e5) return "₹" + trim(v / 1e5) + " L";
    return "₹" + v.toLocaleString("en-IN");
  }
  function trim(n) {
    var s = n >= 100 ? n.toFixed(0) : n >= 10 ? n.toFixed(1) : n.toFixed(2);
    return s.replace(/\.0+$/, "").replace(/(\.\d)0$/, "$1");
  }
  function rate(v) {
    if (v == null) return null;
    return "₹" + trim(v) + " L/bigha";
  }
  function areaTxt(l) {
    var parts = [];
    if (l.area_bigha) parts.push(trim(l.area_bigha) + " bigha");
    if (l.area_hectare) parts.push(trim(l.area_hectare) + " ha");
    return parts.join(" · ");
  }
  function areaShort(l) {
    if (l.unit && /Sq/i.test(l.unit) && l.area_input) return l.area_input.replace(/\s+/g, " ");
    if (l.area_bigha) return trim(l.area_bigha) + " bigha";
    if (l.area_hectare) return trim(l.area_hectare) + " ha";
    return "Land";
  }
  function dateTxt(iso) {
    if (!iso) return "";
    var d = new Date(iso + "T00:00:00");
    if (isNaN(d)) return iso;
    return d.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
  }
  function title(l) {
    var place = l.tehsil || l.city || l.district;
    var t = areaShort(l) + " " + (TYPE_LABEL[l.type] || l.type || "land") + " in " + place;
    return t.charAt(0).toUpperCase() + t.slice(1);
  }
  function placeLine(l) {
    var bits = [];
    if (l.city && l.city !== l.tehsil) bits.push(l.city + (l.city_hi ? " (" + l.city_hi + ")" : ""));
    if (l.tehsil) bits.push(l.tehsil + " tehsil");
    bits.push(l.district);
    return bits.join(" · ");
  }
  function suspect(l) { return (l.flags || []).indexOf("rate_suspect") >= 0; }
  function hasClearTitle(l) { return (l.features || []).some(function (f) { return /Clear Title/i.test(f); }); }

  /* ---------- load ---------- */
  function load() {
    fetch("data/index.json", { cache: "no-store" })
      .then(function (r) { if (!r.ok) throw new Error("index " + r.status); return r.json(); })
      .then(function (idx) {
        META = idx;
        return Promise.all(idx.cities.map(function (c) {
          return fetch(c.file, { cache: "no-store" }).then(function (r) { return r.json(); })
            .then(function (d) {
              (d.listings || []).forEach(function (l) {
                l.district = d.district || l.district;
                l.district_hi = d.district_hi || l.district_hi;
                ALL.push(l);
              });
            });
        }));
      })
      .then(function () { boot(); })
      .catch(function (e) {
        $("#resultsSub").textContent = "Listings could not load. Please refresh the page.";
        console.error(e);
      });
  }

  function boot() {
    ALL.sort(function (a, b) { return a.code < b.code ? -1 : 1; });
    $("#statTotal").textContent = ALL.length;
    $("#statDistricts").textContent = META.cities.length;
    $("#heroDistricts").textContent = META.cities.length;
    var rates = ALL.filter(function (l) { return l.price_per_bigha_lakh && !suspect(l); })
                   .map(function (l) { return l.price_per_bigha_lakh; }).sort(function (a, b) { return a - b; });
    if (rates.length) $("#statMedian").textContent = "₹" + trim(rates[Math.floor(rates.length / 2)]) + " L/bigha";
    $("#statUpdated").textContent = META.generated ? dateTxt(META.generated) : "…";

    fillDistricts();
    fillTypes();
    buildDistrictCards();
    wire();
    render();
  }

  function fillDistricts() {
    var sel = $("#fDistrict");
    META.cities.forEach(function (c) {
      var o = el("option", null, c.district + " (" + c.count + ")");
      o.value = c.district;
      sel.appendChild(o);
    });
  }
  function fillTypes() {
    var counts = {};
    ALL.forEach(function (l) { counts[l.type] = (counts[l.type] || 0) + 1; });
    var sel = $("#fType");
    Object.keys(counts).sort(function (a, b) { return counts[b] - counts[a]; }).forEach(function (t) {
      var o = el("option", null, t + " (" + counts[t] + ")");
      o.value = t;
      sel.appendChild(o);
    });
  }
  function fillTehsils() {
    var sel = $("#fTehsil");
    sel.innerHTML = "";
    var all = el("option", null, "All tehsils"); all.value = "all"; sel.appendChild(all);
    var seen = {};
    ALL.filter(function (l) { return state.district === "all" || l.district === state.district; })
      .forEach(function (l) { if (l.tehsil) seen[l.tehsil] = (seen[l.tehsil] || 0) + 1; });
    Object.keys(seen).sort().forEach(function (t) {
      var o = el("option", null, t + " (" + seen[t] + ")");
      o.value = t;
      sel.appendChild(o);
    });
    if (seen[state.tehsil]) sel.value = state.tehsil; else state.tehsil = "all";
  }
  function buildDistrictCards() {
    var g = $("#districtGrid");
    g.innerHTML = "";
    META.cities.forEach(function (c) {
      var b = el("button", "district-card");
      b.type = "button";
      b.appendChild(el("strong", null, c.district));
      var sub = c.district_hi ? c.district_hi + " · " : "";
      b.appendChild(el("small", null, sub + c.count + " listings"));
      if (c.price_per_bigha_lakh_median) b.appendChild(el("small", null, "median ₹" + trim(c.price_per_bigha_lakh_median) + " L/bigha"));
      b.addEventListener("click", function () {
        state.district = c.district; state.tehsil = "all";
        $("#fDistrict").value = c.district;
        fillTehsils();
        document.getElementById("listings").scrollIntoView({ behavior: "smooth", block: "start" });
        render();
      });
      g.appendChild(b);
    });
  }

  /* ---------- filtering ---------- */
  function filtered() {
    var q = state.q.trim().toLowerCase();
    return ALL.filter(function (l) {
      if (state.district !== "all" && l.district !== state.district) return false;
      if (state.tehsil !== "all" && l.tehsil !== state.tehsil) return false;
      if (state.type !== "all" && l.type !== state.type) return false;
      if (state.seller !== "all" && l.seller !== state.seller) return false;
      if (state.clearTitle && !hasClearTitle(l)) return false;
      if (state.hideUnpriced && !l.price) return false;
      if (state.areaMin != null && (l.area_bigha == null || l.area_bigha < state.areaMin)) return false;
      if (state.areaMax != null && (l.area_bigha == null || l.area_bigha > state.areaMax)) return false;
      if (state.price !== "all") {
        var p = state.price.split("-");
        var lo = p[0] ? Number(p[0]) : 0;
        var hi = p[1] ? Number(p[1]) : Infinity;
        if (!l.price || l.price < lo || l.price > hi) return false;
      }
      if (q) {
        var hay = [l.title, l.city, l.city_hi, l.tehsil, l.tehsil_hi, l.district, l.district_hi,
                   l.type, (l.features || []).join(" ")].join(" ").toLowerCase();
        if (hay.indexOf(q) === -1) return false;
      }
      return true;
    });
  }

  function sortList(arr) {
    var s = state.sort;
    var by = {
      rate_asc: function (a, b) { return rateVal(a) - rateVal(b); },
      rate_desc: function (a, b) { return rateVal(b) - rateVal(a); },
      price_asc: function (a, b) { return (a.price || Infinity) - (b.price || Infinity); },
      price_desc: function (a, b) { return (b.price || 0) - (a.price || 0); },
      area_desc: function (a, b) { return (b.area_bigha || 0) - (a.area_bigha || 0); },
      area_asc: function (a, b) { return (a.area_bigha || Infinity) - (b.area_bigha || Infinity); },
      newest: function (a, b) { return (b.listed || "").localeCompare(a.listed || ""); }
    }[s];
    return arr.slice().sort(by);
  }
  function rateVal(l) { return (l.price_per_bigha_lakh && !suspect(l)) ? l.price_per_bigha_lakh : Infinity; }

  /* ---------- render ---------- */
  function render() {
    var list = sortList(filtered());
    var label = state.district === "all" ? "All listings" : state.district + " listings";
    $("#resultsTitle").textContent = label;
    $("#resultsSub").textContent = list.length + (list.length === 1 ? " listing" : " listings") +
      (state.tehsil !== "all" ? " in " + state.tehsil + " tehsil" : "") +
      " · sorted by " + ($("#sortBy").selectedOptions[0] || {}).textContent;
    $("#empty").hidden = list.length > 0;
    $("#cards").innerHTML = "";
    $("#table").innerHTML = "";
    if (state.view === "cards") { renderCards(list); }
    else if (state.view === "table") { renderTable(list); }
    else { renderMap(list); }
  }

  function renderCards(list) {
    var box = $("#cards");
    list.forEach(function (l) {
      var c = el("article", "card");
      var top = el("div", "card-top");
      var badge = el("span", "badge " + (TYPE_CLASS[l.type] || ""), l.type || "Land");
      top.appendChild(badge);
      if (l.trending) top.appendChild(el("span", "badge", "Popular"));
      c.appendChild(top);

      c.appendChild(el("h3", null, title(l)));
      c.appendChild(el("p", "loc", placeLine(l)));

      var pr = el("div", "price-row");
      pr.appendChild(el("span", "price", money(l.price)));
      var r = rate(l.price_per_bigha_lakh);
      if (r) {
        var chip = el("span", "rate" + (suspect(l) ? " warn" : ""), suspect(l) ? "Rate to confirm" : r);
        pr.appendChild(chip);
      }
      c.appendChild(pr);

      var facts = el("div", "facts");
      if (l.area_bigha) facts.appendChild(el("span", null, trim(l.area_bigha) + " bigha"));
      if (l.area_hectare) facts.appendChild(el("span", null, trim(l.area_hectare) + " ha"));
      if (l.road) facts.appendChild(el("span", null, l.road + " road"));
      c.appendChild(facts);

      if (l.features && l.features.length) {
        var chips = el("div", "chips");
        l.features.slice(0, 4).forEach(function (f) { chips.appendChild(el("span", "chip", f)); });
        if (l.features.length > 4) chips.appendChild(el("span", "chip", "+" + (l.features.length - 4)));
        c.appendChild(chips);
      }

      var foot = el("div", "card-foot");
      foot.appendChild(el("span", null, (SELLER_LABEL[l.seller] || "Listed") + (l.listed ? " · " + dateTxt(l.listed) : "")));
      var btn = el("button", null, "View details");
      btn.type = "button";
      btn.addEventListener("click", function () { openModal(l); });
      foot.appendChild(btn);
      c.appendChild(foot);
      box.appendChild(c);
    });
  }

  function renderTable(list) {
    var t = $("#table");
    var cols = [
      { k: "land", label: "Land", sort: null },
      { k: "place", label: "Location", sort: null },
      { k: "type", label: "Type", sort: null },
      { k: "bigha", label: "Area (bigha)", sort: "area_asc", num: true },
      { k: "ha", label: "Area (ha)", sort: null, num: true },
      { k: "price", label: "Price", sort: "price_asc", num: true },
      { k: "rate", label: "Rate / bigha", sort: "rate_asc", num: true },
      { k: "seller", label: "Listed by", sort: null }
    ];
    var thead = el("thead"), tr = el("tr");
    cols.forEach(function (c) {
      var th = el("th", c.num ? "num" : null);
      if (c.sort) {
        var b = el("button", null, c.label + (state.sort === c.sort ? " ↑" : state.sort === c.sort.replace("_asc", "_desc") ? " ↓" : ""));
        b.type = "button";
        b.addEventListener("click", function () {
          state.sort = state.sort === c.sort ? c.sort.replace("_asc", "_desc") : c.sort;
          $("#sortBy").value = state.sort;
          render();
        });
        th.appendChild(b);
      } else { th.textContent = c.label; }
      tr.appendChild(th);
    });
    thead.appendChild(tr); t.appendChild(thead);
    var tb = el("tbody");
    list.forEach(function (l) {
      var row = el("tr");
      row.addEventListener("click", function () { openModal(l); });
      var td1 = el("td"); td1.appendChild(el("div", "t-name", title(l)));
      row.appendChild(td1);
      var td2 = el("td"); td2.appendChild(el("div", "t-loc", placeLine(l))); row.appendChild(td2);
      row.appendChild(el("td", null, l.type || ""));
      row.appendChild(el("td", "num", l.area_bigha ? trim(l.area_bigha) : "…"));
      row.appendChild(el("td", "num", l.area_hectare ? trim(l.area_hectare) : "…"));
      row.appendChild(el("td", "num", money(l.price)));
      var rr = rate(l.price_per_bigha_lakh);
      row.appendChild(el("td", "num", suspect(l) ? "Confirm" : (rr || "…")));
      row.appendChild(el("td", null, SELLER_LABEL[l.seller] || "…"));
      tb.appendChild(row);
    });
    t.appendChild(tb);
  }

  function renderMap(list) {
    if (!map) {
      map = L.map("map", { scrollWheelZoom: true, zoomControl: true }).setView([26.6, 75.5], 7);
      L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 18,
        attribution: "Map data © OpenStreetMap contributors"
      }).addTo(map);
      var lg = $("#mapLegend");
      Object.keys(TYPE_COLOR).forEach(function (k) {
        var d = el("div");
        var i = el("i"); i.style.background = TYPE_COLOR[k];
        d.appendChild(i); d.appendChild(document.createTextNode(k));
        lg.appendChild(d);
      });
    }
    setTimeout(function () { map.invalidateSize(); }, 60);
    if (layer) { map.removeLayer(layer); }
    layer = L.layerGroup().addTo(map);
    var pts = [];
    list.forEach(function (l) {
      if (l.lat == null || l.lon == null) return;
      pts.push([l.lat, l.lon]);
      var m = L.circleMarker([l.lat, l.lon], {
        radius: 7, color: "#fff", weight: 1.5, fillColor: TYPE_COLOR[l.type] || "#0f5d45", fillOpacity: .95
      });
      var html = '<div style="font:600 13px/1.35 system-ui,sans-serif;min-width:170px">' +
        '<div style="color:#131820">' + escapeHtml(title(l)) + '</div>' +
        '<div style="color:#697384;font-weight:500;margin:2px 0 4px">' + escapeHtml(placeLine(l)) + '</div>' +
        '<div style="font-weight:700;color:#0f5d45">' + escapeHtml(money(l.price)) + '</div>' +
        (rate(l.price_per_bigha_lakh) ? '<div style="color:#697384;font-weight:500">' + escapeHtml(suspect(l) ? "Rate to confirm" : rate(l.price_per_bigha_lakh)) + '</div>' : "") +
        '</div>';
      m.bindPopup(html, { closeButton: true });
      m.on("click", function () { setTimeout(function () { openModal(l); }, 150); });
      layer.addLayer(m);
    });
    if (pts.length) {
      map.fitBounds(pts, { padding: [40, 40], maxZoom: 11 });
    }
  }
  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c];
    });
  }

  /* ---------- modal ---------- */
  function openModal(l) {
    var b = $("#modalBody");
    b.innerHTML = "";
    var h = el("h3", "m-title", title(l));
    b.appendChild(h);
    b.appendChild(el("p", "m-loc", placeLine(l)));

    var grid = el("dl", "m-grid");
    addFact(grid, "Price", money(l.price));
    var r = rate(l.price_per_bigha_lakh);
    addFact(grid, "Rate per bigha", suspect(l) ? "To confirm with seller" : (r || "…"));
    addFact(grid, "Area", areaTxt(l) || "…");
    if (l.area_sqm) addFact(grid, "Area (sq m)", Number(l.area_sqm).toLocaleString("en-IN"));
    addFact(grid, "Land type", l.type || "…");
    addFact(grid, "Listed by", SELLER_LABEL[l.seller] || "Not stated");
    if (l.road) addFact(grid, "Road", l.road);
    addFact(grid, "Listed on", dateTxt(l.listed) || "…");
    b.appendChild(grid);

    if (l.features && l.features.length) {
      b.appendChild(el("h3", null, "Features"));
      var chips = el("div", "chips");
      l.features.forEach(function (f) { chips.appendChild(el("span", "chip", f)); });
      b.appendChild(chips);
    }
    if (l.desc) {
      b.appendChild(el("h3", null, "Seller note"));
      var p = el("p", null, l.desc);
      p.style.color = "#39424f";
      b.appendChild(p);
    }
    if (suspect(l)) {
      var warn = el("p", "flag", "Rate to confirm: the asking price does not match the land size in this entry. Ask the seller before using this rate.");
      warn.style.display = "block";
      warn.style.marginTop = "14px";
      b.appendChild(warn);
    }

    var acts = el("div", "m-actions");
    if (l.lat != null && l.lon != null) {
      var a1 = el("a", "primary", "Open in Google Maps");
      a1.href = "https://www.google.com/maps?q=" + l.lat + "," + l.lon;
      a1.target = "_blank"; a1.rel = "noopener";
      acts.appendChild(a1);
      var a2 = el("a", null, "Show on this map");
      a2.href = "#";
      a2.addEventListener("click", function (ev) {
        ev.preventDefault(); closeModal(); setView("map");
        setTimeout(function () { map.setView([l.lat, l.lon], 13); }, 200);
      });
      acts.appendChild(a2);
    }
    b.appendChild(acts);

    $("#modal").hidden = false;
    document.body.style.overflow = "hidden";
  }
  function addFact(dl, k, v) {
    var d = el("div");
    d.appendChild(el("dt", null, k));
    d.appendChild(el("dd", null, v));
    dl.appendChild(d);
  }
  function closeModal() {
    $("#modal").hidden = true;
    document.body.style.overflow = "";
  }

  /* ---------- wiring ---------- */
  function setView(v) {
    state.view = v;
    $("#cardsView").hidden = v !== "cards";
    $("#tableView").hidden = v !== "table";
    $("#mapView").hidden = v !== "map";
    Array.prototype.forEach.call(document.querySelectorAll(".segmented button"), function (b) {
      var on = b.dataset.view === v;
      b.classList.toggle("active", on);
      b.setAttribute("aria-selected", on ? "true" : "false");
    });
    render();
  }

  function wire() {
    $("#q").addEventListener("input", function (e) {
      state.q = e.target.value;
      $("#qClear").hidden = !state.q;
      render();
    });
    $("#qClear").addEventListener("click", function () {
      state.q = ""; $("#q").value = ""; $("#qClear").hidden = true; render();
    });
    $("#fDistrict").addEventListener("change", function (e) {
      state.district = e.target.value; state.tehsil = "all"; fillTehsils(); render();
    });
    $("#fTehsil").addEventListener("change", function (e) { state.tehsil = e.target.value; render(); });
    $("#fType").addEventListener("change", function (e) { state.type = e.target.value; render(); });
    $("#fSeller").addEventListener("change", function (e) { state.seller = e.target.value; render(); });
    $("#fAreaMin").addEventListener("input", function (e) {
      state.areaMin = e.target.value === "" ? null : Number(e.target.value); render();
    });
    $("#fAreaMax").addEventListener("input", function (e) {
      state.areaMax = e.target.value === "" ? null : Number(e.target.value); render();
    });
    $("#fPrice").addEventListener("change", function (e) { state.price = e.target.value; render(); });
    $("#fVerified").addEventListener("change", function (e) { state.clearTitle = e.target.checked; render(); });
    $("#fPriced").addEventListener("change", function (e) { state.hideUnpriced = e.target.checked; render(); });
    $("#sortBy").addEventListener("change", function (e) { state.sort = e.target.value; render(); });
    $("#resetBtn").addEventListener("click", resetAll);
    $("#emptyReset").addEventListener("click", resetAll);
    Array.prototype.forEach.call(document.querySelectorAll(".segmented button"), function (b) {
      b.addEventListener("click", function () { setView(b.dataset.view); });
    });
    $("#modal").addEventListener("click", function (e) {
      if (e.target.hasAttribute("data-close")) closeModal();
    });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && !$("#modal").hidden) closeModal();
    });
  }

  function resetAll() {
    state.q = ""; state.district = "all"; state.tehsil = "all"; state.type = "all";
    state.seller = "all"; state.areaMin = null; state.areaMax = null; state.price = "all";
    state.clearTitle = false; state.hideUnpriced = false;
    $("#q").value = ""; $("#qClear").hidden = true;
    $("#fDistrict").value = "all"; $("#fType").value = "all"; $("#fSeller").value = "all";
    $("#fPrice").value = "all"; $("#fVerified").checked = false; $("#fPriced").checked = false;
    $("#fAreaMin").value = ""; $("#fAreaMax").value = "";
    fillTehsils();
    render();
  }

  load();
})();
