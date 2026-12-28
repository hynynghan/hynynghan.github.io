"use strict";

(() => {
  // ISO dates stay readable without JS. UTC keeps travel dates independent of the visitor's time zone.
  function formatTravelDates(root) {
    for (const label of root.querySelectorAll(".travel-date")) {
      const dates = [...label.querySelectorAll("time")].map(time => time.textContent.trim());
      if (!dates.length) continue;
      const [start, end] = dates.map(value => new Date(value));
      if (isNaN(start) || (end && (isNaN(end) || end < start))) continue;
      const format = new Intl.DateTimeFormat("en-US", {
        month: "short", year: "numeric", timeZone: "UTC",
        day: dates[0].length === 10 ? "numeric" : undefined
      });
      if (!end) {
        const time = label.querySelector("time");
        time.dateTime = dates[0];
        time.textContent = format.format(start);
      } else if (format.formatRange && dates[0].length === dates[1].length) {
        label.textContent = format.formatRange(start, end);
      }
    }
  }

  function homeItems(section) {
    const pinned = [];
    const regular = [];
    for (const item of section.querySelectorAll(".news-month > ul > li, .updates-list > li")) {
      if (item.dataset.home === "pin") pinned.push(item);
      else if (item.dataset.home !== "hide" && section.dataset.homeMode !== "manual") regular.push(item);
    }
    return pinned.concat(regular).slice(0, 6);
  }

  function preview(item) {
    const row = document.createElement("li");
    const month = item.closest(".news-month");
    const contents = item.cloneNode(true);
    const date = month ? month.querySelector("time").cloneNode(true) : contents.querySelector(".travel-date");
    row.append(date);
    const body = document.createElement("span");
    const source = contents.querySelector("template")?.content || contents;
    body.append(...source.childNodes);
    row.append(body);
    return row;
  }

  async function loadHome(home) {
    const response = await fetch("news.html", { cache: "no-cache" });
    if (!response.ok) throw new Error(response.statusText);
    const archive = new DOMParser().parseFromString(await response.text(), "text/html");
    formatTravelDates(archive);
    for (const section of home.querySelectorAll("section")) {
      const items = homeItems(archive.getElementById(section.id));
      section.querySelector("ul").replaceChildren(...items.map(preview));
    }
  }

  function setupHomeTabs(home) {
    const screenMode = matchMedia("screen");
    const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
    const header = home.querySelector(".updates-switch");
    const track = home.querySelector(".updates-grid");
    const tabs = [...header.querySelectorAll("button")];
    const panels = [...track.children];
    const more = panels.map(panel => panel.querySelector(".updates-heading a").cloneNode(true));
    header.append(...more);
    let active = 0;
    let settle;

    function select(index) {
      active = index;
      tabs.forEach((tab, i) => {
        const selected = i === active;
        tab.setAttribute("aria-selected", String(selected));
        tab.tabIndex = selected ? 0 : -1;
        more[i].hidden = !selected;
        panels[i].inert = !selected;
      });
    }

    function show(index, animate = true) {
      select(index);
      track.scrollTo({
        left: index * (track.scrollWidth - track.clientWidth),
        behavior: animate && !reducedMotion.matches ? "smooth" : "instant"
      });
    }

    function configure() {
      clearTimeout(settle);
      header.hidden = !screenMode.matches;
      panels.forEach((panel, i) => {
        panel.inert = false;
        panel.setAttribute("aria-labelledby", screenMode.matches ? tabs[i].id : panel.querySelector("h2").id);
        if (screenMode.matches) panel.setAttribute("role", "tabpanel");
        else panel.removeAttribute("role");
      });
      if (screenMode.matches) show(active, false);
    }

    tabs.forEach((tab, index) => {
      tab.addEventListener("click", () => show(index));
      tab.addEventListener("keydown", event => {
        const keys = { ArrowLeft: 1 - index, ArrowRight: 1 - index, Home: 0, End: 1 };
        if (!(event.key in keys)) return;
        event.preventDefault();
        tabs[keys[event.key]].focus();
        show(keys[event.key]);
      });
    });
    // Wait for native touch scrolling and snapping to finish before resizing the slot.
    track.addEventListener("scroll", () => {
      if (!screenMode.matches) return;
      clearTimeout(settle);
      settle = setTimeout(() => select(track.scrollLeft > track.clientWidth / 2 ? 1 : 0), 90);
    }, { passive: true });
    function followHash() {
      const index = panels.findIndex(panel => location.hash === "#" + panel.id);
      if (index !== -1 && screenMode.matches) show(index, false);
    }
    screenMode.addEventListener("change", configure);
    window.addEventListener("hashchange", followHash);
    configure();
    followHash();
  }

  const home = document.querySelector(".home-updates");
  if (home) {
    setupHomeTabs(home);
    // Links to both archives are always available, including when a fetch fails.
    home.setAttribute("aria-busy", "true");
    loadHome(home)
      .catch(error => console.warn("Could not load news.html", error))
      .finally(() => home.removeAttribute("aria-busy"));
  } else {
    formatTravelDates(document);
    // Let a long travel column scroll to its last item before it sticks.
    const travel = document.querySelector(".updates-archive #travel");
    if (travel && typeof ResizeObserver !== "undefined") {
      new ResizeObserver(() => {
        travel.style.setProperty("--travel-height", travel.offsetHeight + "px");
      }).observe(travel);
    }
  }
})();
