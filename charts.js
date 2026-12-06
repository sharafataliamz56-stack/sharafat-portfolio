/* ============================================================
   charts.js — small SVG chart renderer
   Columns and lines only. Single y-axis, always. Legend for 2+
   series, sparing direct labels, hover tooltip, table view.
   Config lives in <script type="application/json"> inside the card.
   ============================================================ */

(function () {
  "use strict";

  var SERIES_VARS = ["--series-1", "--series-2"];

  function cssVar(name) {
    return getComputedStyle(document.documentElement)
      .getPropertyValue(name)
      .trim();
  }

  function colorFor(i) {
    return cssVar(SERIES_VARS[i % SERIES_VARS.length]) || "#338ced";
  }

  /* ---------- number formatting ---------- */

  function fmt(value, unit, compact) {
    var u = unit || {};
    var prefix = u.prefix || "";
    var suffix = u.suffix || "";
    var n = value;
    var out;

    if (compact && Math.abs(n) >= 1000000) {
      out = trimZero(n / 1000000, 2) + "M";
    } else if (compact && Math.abs(n) >= 1000) {
      out = trimZero(n / 1000, Math.abs(n) >= 100000 ? 0 : 1) + "K";
    } else if (Math.abs(n) >= 1000) {
      out = Math.round(n).toLocaleString("en-US");
    } else if (Number.isInteger(n)) {
      out = String(n);
    } else {
      out = trimZero(n, 2);
    }
    return prefix + out + suffix;
  }

  function trimZero(n, places) {
    var s = n.toFixed(places);
    if (s.indexOf(".") > -1) s = s.replace(/\.?0+$/, "");
    return s;
  }

  /* ---------- axis scale ---------- */

  function niceScale(min, max, count) {
    if (min > 0) min = 0;
    if (max === min) max = min + 1;
    var span = max - min;
    var raw = span / count;
    var mag = Math.pow(10, Math.floor(Math.log10(raw)));
    var norm = raw / mag;
    var step;
    if (norm <= 1) step = 1;
    else if (norm <= 2) step = 2;
    else if (norm <= 2.5) step = 2.5;
    else if (norm <= 5) step = 5;
    else step = 10;
    step *= mag;
    var niceMax = Math.ceil(max / step) * step;
    var niceMin = Math.floor(min / step) * step;
    var ticks = [];
    for (var v = niceMin; v <= niceMax + step * 0.001; v += step) {
      ticks.push(Math.round(v * 1e6) / 1e6);
    }
    return { min: niceMin, max: niceMax, ticks: ticks };
  }

  /* ---------- svg helpers ---------- */

  var NS = "http://www.w3.org/2000/svg";

  function el(tag, attrs) {
    var node = document.createElementNS(NS, tag);
    for (var k in attrs) {
      if (attrs[k] !== null && attrs[k] !== undefined) {
        node.setAttribute(k, attrs[k]);
      }
    }
    return node;
  }

  /* Rounded-top bar: 4px corners at the data end, square at baseline. */
  function barPath(x, y, w, h, r) {
    if (h <= 0.5) return "";
    var rad = Math.min(r, w / 2, h);
    return (
      "M" +
      x +
      "," +
      (y + h) +
      "V" +
      (y + rad) +
      "a" +
      rad +
      "," +
      rad +
      " 0 0 1 " +
      rad +
      ",-" +
      rad +
      "H" +
      (x + w - rad) +
      "a" +
      rad +
      "," +
      rad +
      " 0 0 1 " +
      rad +
      "," +
      rad +
      "V" +
      (y + h) +
      "Z"
    );
  }

  /* ============================================================
     Renderer
     ============================================================ */

  function render(card) {
    var cfgNode = card.querySelector('script[type="application/json"]');
    if (!cfgNode) return;
    var cfg;
    try {
      cfg = JSON.parse(cfgNode.textContent);
    } catch (e) {
      return;
    }

    var plot = card.querySelector(".chart__plot");
    if (!plot) return;

    var compact = cfg.unit && cfg.unit.compact !== false;
    var series = cfg.series || [];
    var cats = cfg.categories || [];

    /* legend (2+ series only) */
    var legendHost = card.querySelector(".chart__legend");
    if (legendHost) {
      legendHost.innerHTML = "";
      if (series.length > 1) {
        series.forEach(function (s, i) {
          var span = document.createElement("span");
          var swatch = document.createElement("i");
          swatch.style.background = colorFor(i);
          span.appendChild(swatch);
          span.appendChild(document.createTextNode(s.name));
          legendHost.appendChild(span);
        });
      }
    }

    draw();

    var raf;
    var ro =
      typeof ResizeObserver === "function"
        ? new ResizeObserver(function () {
            cancelAnimationFrame(raf);
            raf = requestAnimationFrame(draw);
          })
        : null;
    if (ro) ro.observe(plot);
    else window.addEventListener("resize", function () {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(draw);
    });

    buildTable();

    /* ---------------- draw ---------------- */

    function draw() {
      var width = Math.max(260, plot.clientWidth || 600);
      var isNarrow = width < 420;
      var height = cfg.height || (isNarrow ? 230 : 280);

      var padT = 26;
      var padB = 34;
      var padR = cfg.type === "line" ? (isNarrow ? 16 : 54) : 8;
      var padL = measureAxisWidth(isNarrow);

      var plotW = width - padL - padR;
      var plotH = height - padT - padB;

      var all = [];
      series.forEach(function (s) {
        s.values.forEach(function (v) {
          if (typeof v === "number") all.push(v);
        });
      });
      var scale = niceScale(
        cfg.yMin !== undefined ? cfg.yMin : Math.min.apply(null, all),
        Math.max.apply(null, all),
        isNarrow ? 3 : cfg.yTicks || 4
      );

      function yOf(v) {
        return (
          padT + plotH - ((v - scale.min) / (scale.max - scale.min)) * plotH
        );
      }

      var svg = el("svg", {
        viewBox: "0 0 " + width + " " + height,
        role: "img",
        "aria-label": cfg.alt || cfg.title || "Chart",
        preserveAspectRatio: "xMidYMid meet"
      });

      /* gridlines + y ticks */
      scale.ticks.forEach(function (t) {
        var y = yOf(t);
        svg.appendChild(
          el("line", {
            x1: padL,
            x2: padL + plotW,
            y1: y,
            y2: y,
            stroke: t === 0 ? cssVar("--baseline") : cssVar("--gridline"),
            "stroke-width": 1,
            "shape-rendering": "crispEdges"
          })
        );
        var lab = el("text", {
          x: padL - 10,
          y: y + 4,
          "text-anchor": "end",
          fill: cssVar("--ink-3"),
          "font-size": isNarrow ? 10 : 11,
          "font-family": "inherit",
          style: "font-variant-numeric:tabular-nums"
        });
        lab.textContent = fmt(t, cfg.unit, true);
        svg.appendChild(lab);
      });

      var bandW = plotW / cats.length;

      /* x labels */
      cats.forEach(function (c, i) {
        var skip = isNarrow && cats.length > 4 && i % 2 === 1;
        if (skip) return;
        var lab = el("text", {
          x: padL + bandW * i + bandW / 2,
          y: height - 12,
          "text-anchor": "middle",
          fill: cssVar("--ink-3"),
          "font-size": isNarrow ? 10 : 11,
          "font-family": "inherit"
        });
        lab.textContent = c;
        svg.appendChild(lab);
      });

      var marksByIndex = [];

      if (cfg.type === "line") {
        drawLines();
      } else {
        drawColumns();
      }

      /* hover bands */
      var hoverLayer = el("g", { class: "chart__hover" });
      cats.forEach(function (c, i) {
        var rect = el("rect", {
          x: padL + bandW * i,
          y: padT,
          width: bandW,
          height: plotH,
          fill: "transparent",
          style: "cursor:crosshair"
        });
        rect.addEventListener("pointerenter", function () {
          showTip(i, padL + bandW * i + bandW / 2);
        });
        rect.addEventListener("pointermove", function () {
          showTip(i, padL + bandW * i + bandW / 2);
        });
        rect.addEventListener("pointerleave", hideTip);
        hoverLayer.appendChild(rect);
      });
      svg.appendChild(hoverLayer);

      plot.querySelectorAll("svg").forEach(function (n) {
        n.remove();
      });
      plot.insertBefore(svg, plot.firstChild);

      ensureTip();

      /* ---- marks ---- */

      function drawColumns() {
        var gap = 2;
        var inner = bandW * 0.56;
        var per = Math.min(
          24,
          (inner - gap * (series.length - 1)) / series.length
        );
        per = Math.max(6, per);
        var groupW = per * series.length + gap * (series.length - 1);

        cats.forEach(function (c, i) {
          var startX = padL + bandW * i + (bandW - groupW) / 2;
          series.forEach(function (s, si) {
            var v = s.values[i];
            if (typeof v !== "number") return;
            var y = yOf(v);
            var h = yOf(scale.min) - y;
            var x = startX + si * (per + gap);
            var d = barPath(x, y, per, h, 4);
            if (!d) return;
            svg.appendChild(
              el("path", { d: d, fill: colorFor(si), "pointer-events": "none" })
            );
          });
        });

        /* direct label: final category only */
        if (cfg.labelLast !== false && cats.length) {
          var li = cats.length - 1;
          var startX2 = padL + bandW * li + (bandW - groupW) / 2;
          series.forEach(function (s, si) {
            var v = s.values[li];
            if (typeof v !== "number") return;
            var x = startX2 + si * (per + gap) + per / 2;
            var t = el("text", {
              x: x,
              y: yOf(v) - 9,
              "text-anchor": series.length > 1 && si === 0 ? "middle" : "middle",
              fill: cssVar("--ink-1"),
              "font-size": isNarrow ? 10 : 11.5,
              "font-weight": 600,
              "font-family": "inherit",
              "pointer-events": "none"
            });
            t.textContent = fmt(v, cfg.unit, compact);
            svg.appendChild(t);
          });
        }
      }

      function drawLines() {
        series.forEach(function (s, si) {
          var pts = [];
          s.values.forEach(function (v, i) {
            if (typeof v !== "number") return;
            pts.push([padL + bandW * i + bandW / 2, yOf(v)]);
          });
          if (!pts.length) return;

          var d = pts
            .map(function (p, i) {
              return (i ? "L" : "M") + p[0] + "," + p[1];
            })
            .join(" ");

          svg.appendChild(
            el("path", {
              d: d,
              fill: "none",
              stroke: colorFor(si),
              "stroke-width": 2,
              "stroke-linejoin": "round",
              "stroke-linecap": "round",
              "pointer-events": "none"
            })
          );

          pts.forEach(function (p) {
            svg.appendChild(
              el("circle", {
                cx: p[0],
                cy: p[1],
                r: 4,
                fill: colorFor(si),
                stroke: cssVar("--surface-1"),
                "stroke-width": 2,
                "pointer-events": "none"
              })
            );
          });

          /* end label */
          if (cfg.labelLast !== false && !isNarrow) {
            var last = pts[pts.length - 1];
            var t = el("text", {
              x: last[0] + 10,
              y: last[1] + 4,
              fill: cssVar("--ink-1"),
              "font-size": 11.5,
              "font-weight": 600,
              "font-family": "inherit",
              "pointer-events": "none"
            });
            t.textContent = fmt(
              s.values[s.values.length - 1],
              cfg.unit,
              compact
            );
            svg.appendChild(t);
          }
        });
      }

      /* ---- tooltip ---- */

      var crosshair = null;

      function ensureTip() {
        if (!plot.querySelector(".chart__tip")) {
          var tip = document.createElement("div");
          tip.className = "chart__tip";
          plot.appendChild(tip);
        }
      }

      function showTip(i, cx) {
        var tip = plot.querySelector(".chart__tip");
        if (!tip) return;
        var rows = series
          .map(function (s, si) {
            var v = s.values[i];
            if (typeof v !== "number") return "";
            return (
              '<li><i style="background:' +
              colorFor(si) +
              '"></i><em>' +
              escapeHtml(s.name) +
              "</em><span>" +
              fmt(v, cfg.unit, compact) +
              "</span></li>"
            );
          })
          .join("");
        tip.innerHTML =
          "<b>" + escapeHtml(cats[i]) + "</b><ul>" + rows + "</ul>";
        tip.dataset.show = "1";

        var ratio = plot.clientWidth / width;
        var leftPx = cx * ratio;
        var clamped = Math.max(
          70,
          Math.min(plot.clientWidth - 70, leftPx)
        );
        tip.style.left = clamped + "px";
        tip.style.top = padT * ratio + plotH * ratio * 0.34 + "px";

        if (cfg.type === "line") {
          if (!crosshair) {
            crosshair = el("line", {
              stroke: cssVar("--baseline"),
              "stroke-width": 1,
              "pointer-events": "none"
            });
            svg.insertBefore(crosshair, svg.firstChild.nextSibling);
          }
          crosshair.setAttribute("x1", cx);
          crosshair.setAttribute("x2", cx);
          crosshair.setAttribute("y1", padT);
          crosshair.setAttribute("y2", padT + plotH);
          crosshair.setAttribute("opacity", 1);
        }
      }

      function hideTip() {
        var tip = plot.querySelector(".chart__tip");
        if (tip) tip.dataset.show = "0";
        if (crosshair) crosshair.setAttribute("opacity", 0);
      }

      function measureAxisWidth(narrow) {
        var vals = [];
        series.forEach(function (s) {
          s.values.forEach(function (v) {
            if (typeof v === "number") vals.push(v);
          });
        });
        var longest = fmt(Math.max.apply(null, vals), cfg.unit, true);
        return Math.max(narrow ? 30 : 36, longest.length * (narrow ? 6 : 7) + 14);
      }
    }

    /* ---------------- table view ---------------- */

    function buildTable() {
      var host = card.querySelector(".chart__table");
      var btn = card.querySelector(".chart__toggle");
      if (!host) return;

      var head =
        "<tr><th scope=\"col\">" +
        escapeHtml(cfg.xLabel || "Period") +
        "</th>" +
        series
          .map(function (s) {
            return '<th scope="col">' + escapeHtml(s.name) + "</th>";
          })
          .join("") +
        "</tr>";

      var body = cats
        .map(function (c, i) {
          return (
            '<tr><th scope="row">' +
            escapeHtml(c) +
            "</th>" +
            series
              .map(function (s) {
                var v = s.values[i];
                return (
                  "<td>" +
                  (typeof v === "number" ? fmt(v, cfg.unit, false) : "—") +
                  "</td>"
                );
              })
              .join("") +
            "</tr>"
          );
        })
        .join("");

      host.innerHTML =
        '<div class="table-wrap"><table><thead>' +
        head +
        "</thead><tbody>" +
        body +
        "</tbody></table></div>";
      host.hidden = true;

      if (btn) {
        btn.addEventListener("click", function () {
          var open = host.hidden;
          host.hidden = !open;
          btn.textContent = open ? "Hide data table" : "View data table";
          btn.setAttribute("aria-expanded", open ? "true" : "false");
        });
        btn.setAttribute("aria-expanded", "false");
      }
    }
  }

  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return {
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
      }[c];
    });
  }

  function init() {
    document.querySelectorAll("[data-chart]").forEach(render);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
