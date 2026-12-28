(function () {
      const API_BASE = "https://apex-rush-server.amaljoshua.workers.dev";
      const REPO = "amaljoshua/apex-rush-releases";
      const RELEASE_API = `https://api.github.com/repos/${REPO}/releases/latest`;
      const FALLBACK_APK = `https://github.com/${REPO}/releases/latest/download/ApexRush3D.apk`;
      const FALLBACK_WIN = `https://github.com/${REPO}/releases/latest/download/ApexRush3D-Windows.zip`;

      const CAR_NAMES = {
        car_01: "V12 Grand Tourer",
        car_02: "Electric Super GT",
        car_03: "Front-Engine Track Supercar",
        car_04: "GT Race Supercar",
        car_05: "Wedge Supercar",
        car_06: "Electric Hypercar",
      };

      const TRACK_LABELS = {
        coastal: "Coastal",
        desert: "Canyon",
        night: "Midnight",
        alpine: "Alpine",
      };

      // --- OS detection & hero CTA ---
      function detectOS() {
        const ua = navigator.userAgent || "";
        const platform = (navigator.userAgentData && navigator.userAgentData.platform) || navigator.platform || "";
        if (/android/i.test(ua)) return "android";
        if (/win/i.test(platform) || /windows/i.test(ua)) return "windows";
        return "other";
      }

      const detectedOS = detectOS();
      const heroAndroid = document.getElementById("hero-android");
      const heroWindows = document.getElementById("hero-windows");
      const cardAndroid = document.getElementById("card-android");
      const cardWindows = document.getElementById("card-windows");
      const btnAndroid = document.getElementById("btn-android");
      const btnWindows = document.getElementById("btn-windows");

      function applyOSHighlight(apkUrl, winUrl) {
        heroAndroid.href = apkUrl;
        heroWindows.href = winUrl;
        heroAndroid.classList.toggle("primary-cta", detectedOS !== "windows");
        heroWindows.classList.toggle("primary-cta", detectedOS === "windows");
        if (detectedOS === "android") {
          cardAndroid.classList.add("is-recommended");
          selectControlsTab("android");
        } else if (detectedOS === "windows") {
          cardWindows.classList.add("is-recommended");
          selectControlsTab("pc");
        }
      }

      // --- Controls toggle ---
      const tabPc = document.getElementById("tab-pc");
      const tabAndroid = document.getElementById("tab-android");
      const panelPc = document.getElementById("controls-pc");
      const panelAndroid = document.getElementById("controls-android");

      function selectControlsTab(which) {
        const isPc = which === "pc";
        tabPc.setAttribute("aria-selected", String(isPc));
        tabAndroid.setAttribute("aria-selected", String(!isPc));
        tabPc.tabIndex = isPc ? 0 : -1;
        tabAndroid.tabIndex = isPc ? -1 : 0;
        panelPc.hidden = !isPc;
        panelAndroid.hidden = isPc;
      }

      tabPc.addEventListener("click", () => selectControlsTab("pc"));
      tabAndroid.addEventListener("click", () => selectControlsTab("android"));

      // Standard keyboard navigation for both sets of tabs.
      function enableTabKeys(tabs) {
        tabs.forEach((tab, index) => {
          tab.tabIndex = tab.getAttribute("aria-selected") === "true" ? 0 : -1;
          tab.addEventListener("keydown", (event) => {
            let next;
            if (event.key === "ArrowRight") next = (index + 1) % tabs.length;
            else if (event.key === "ArrowLeft") next = (index + tabs.length - 1) % tabs.length;
            else if (event.key === "Home") next = 0;
            else if (event.key === "End") next = tabs.length - 1;
            else return;
            event.preventDefault();
            tabs[next].click();
            tabs[next].focus();
          });
        });
      }
      enableTabKeys([tabPc, tabAndroid]);

      applyOSHighlight(FALLBACK_APK, FALLBACK_WIN);

      // --- Server health polling ---
      const statusPill = document.getElementById("server-status");
      const statusLabel = document.getElementById("server-status-label");

      function setStatus(state, shortText, fullPrefix) {
        statusPill.setAttribute("data-state", state);
        statusLabel.textContent = "";
        const prefix = document.createElement("span");
        prefix.className = "status-text-long";
        prefix.textContent = fullPrefix;
        statusLabel.appendChild(prefix);
        statusLabel.appendChild(document.createTextNode(shortText));
      }

      async function checkHealth() {
        try {
          const res = await fetch(`${API_BASE}/api/health`, { cache: "no-store" });
          if (!res.ok) throw new Error("HTTP " + res.status);
          const data = await res.json();
          if (data && data.ok) {
            setStatus("online", "Online", "Server: ");
          } else {
            setStatus("offline", "Degraded", "Server: ");
          }
        } catch {
          setStatus("offline", "Offline", "Server: ");
        }
      }

      checkHealth();
      setInterval(checkHealth, 60000);

      // --- GitHub Releases metadata ---
      function formatMB(bytes) {
        if (!Number.isFinite(bytes) || bytes <= 0) return "Size N/A";
        return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
      }

      function formatCount(n) {
        return Number(n).toLocaleString("en-US");
      }

      async function loadReleaseInfo() {
        const versionText = document.getElementById("version-text");
        const downloadsBadge = document.getElementById("downloads-badge");
        const downloadsText = document.getElementById("downloads-text");
        const releaseMeta = document.getElementById("release-meta");
        const sizeAndroid = document.getElementById("size-android");
        const sizeWindows = document.getElementById("size-windows");

        try {
          const res = await fetch(RELEASE_API, {
            headers: { Accept: "application/vnd.github+json" },
          });
          if (!res.ok) {
            if (res.status === 404) {
              versionText.textContent = "Release pending";
              releaseMeta.textContent = "No public release found on GitHub";
              sizeAndroid.textContent = "Unavailable";
              sizeWindows.textContent = "Unavailable";
              return;
            }
            throw new Error("GitHub API " + res.status);
          }

          const release = await res.json();
          const tag = typeof release.tag_name === "string" ? release.tag_name : "Latest";
          versionText.textContent = tag;

          if (release.published_at) {
            const d = new Date(release.published_at);
            if (!Number.isNaN(d.getTime())) {
              releaseMeta.textContent = `${tag} • Released ${d.toLocaleDateString("en-US", {
                year: "numeric",
                month: "short",
                day: "numeric",
              })}`;
            }
          }

          const assets = Array.isArray(release.assets) ? release.assets : [];
          let totalDownloads = 0;
          let apkUrl = FALLBACK_APK;
          let winUrl = FALLBACK_WIN;
          let apkFound = false;
          let winFound = false;

          for (const asset of assets) {
            const name = String(asset.name || "");
            const dlCount = Number(asset.download_count || 0);
            if (Number.isFinite(dlCount)) totalDownloads += dlCount;

            if (name === "ApexRush3D.apk" || (name.toLowerCase().endsWith(".apk") && !apkFound)) {
              apkFound = true;
              if (asset.browser_download_url) {
                apkUrl = asset.browser_download_url;
                btnAndroid.href = apkUrl;
              }
              sizeAndroid.textContent = formatMB(Number(asset.size));
            } else if (
              name === "ApexRush3D-Windows.zip" ||
              (name.toLowerCase().includes("windows") && name.toLowerCase().endsWith(".zip") && !winFound)
            ) {
              winFound = true;
              if (asset.browser_download_url) {
                winUrl = asset.browser_download_url;
                btnWindows.href = winUrl;
              }
              sizeWindows.textContent = formatMB(Number(asset.size));
            }
          }

          if (!apkFound) sizeAndroid.textContent = "Not attached";
          if (!winFound) sizeWindows.textContent = "Not attached";

          if (assets.length > 0) {
            downloadsBadge.hidden = false;
            downloadsText.textContent = `${formatCount(totalDownloads)} ${totalDownloads === 1 ? "download" : "downloads"}`;
          }

          applyOSHighlight(apkUrl, winUrl);
        } catch {
          versionText.textContent = "Latest Release";
          sizeAndroid.textContent = "Latest APK";
          sizeWindows.textContent = "Latest ZIP";
        }
      }

      loadReleaseInfo();

      // --- Leaderboard ---
      const lbBody = document.getElementById("lb-body");
      const lbUpdated = document.getElementById("lb-updated");
      const lbRefresh = document.getElementById("lb-refresh");
      const lbTabs = Array.from(document.querySelectorAll(".lb-tab"));
      let activeTrack = "coastal";
      let requestSeq = 0;

      function formatLapTime(seconds) {
        const val = Number(seconds);
        if (!Number.isFinite(val) || val < 0) return "--:--.---";
        const mins = Math.floor(val / 60);
        const rem = val - mins * 60;
        const secStr = rem.toFixed(3).padStart(6, "0");
        return `${mins}:${secStr}`;
      }

      function renderSkeleton() {
        lbBody.textContent = "";
        for (let i = 0; i < 4; i++) {
          const row = document.createElement("div");
          row.className = "skeleton-row";
          const left = document.createElement("div");
          left.className = "skel";
          left.style.width = `${38 + (i % 2) * 14}%`;
          const right = document.createElement("div");
          right.className = "skel";
          right.style.width = "64px";
          row.appendChild(left);
          row.appendChild(right);
          lbBody.appendChild(row);
        }
      }

      function renderMessage(text, showRetry) {
        lbBody.textContent = "";
        const box = document.createElement("div");
        box.className = "lb-state";
        const p = document.createElement("div");
        p.textContent = text;
        box.appendChild(p);
        if (showRetry) {
          const retry = document.createElement("button");
          retry.type = "button";
          retry.textContent = "Retry";
          retry.addEventListener("click", () => loadLeaderboard(activeTrack));
          box.appendChild(retry);
        }
        lbBody.appendChild(box);
      }

      function renderLeaderboard(entries) {
        const top = entries.slice(0, 5);
        if (top.length === 0) {
          const label = TRACK_LABELS[activeTrack] || activeTrack;
          renderMessage(`No lap times recorded for ${label} yet. Set the first record in-game.`, false);
          return;
        }

        const table = document.createElement("table");
        table.className = "lb-table";

        const thead = document.createElement("thead");
        const headRow = document.createElement("tr");
        const headers = [
          { text: "#", cls: "" },
          { text: "Driver", cls: "" },
          { text: "Car", cls: "car-col" },
          { text: "Best Lap", cls: "num" },
        ];
        for (const h of headers) {
          const th = document.createElement("th");
          th.scope = "col";
          if (h.cls) th.className = h.cls;
          th.textContent = h.text;
          headRow.appendChild(th);
        }
        thead.appendChild(headRow);
        table.appendChild(thead);

        const tbody = document.createElement("tbody");
        top.forEach((entry, idx) => {
          const tr = document.createElement("tr");

          const tdRank = document.createElement("td");
          tdRank.className = "rank-cell" + (idx < 3 ? ` rank-${idx + 1}` : "");
          tdRank.textContent = String(idx + 1).padStart(2, "0");

          const tdName = document.createElement("td");
          tdName.className = "driver-name";
          tdName.textContent = String(entry.player_name || "Racer");

          const tdCar = document.createElement("td");
          tdCar.className = "car-cell car-col";
          const carId = String(entry.car_id || "");
          tdCar.textContent = CAR_NAMES[carId] || carId || "—";

          const tdTime = document.createElement("td");
          tdTime.className = "time-cell num";
          tdTime.textContent = formatLapTime(entry.lap_time);

          tr.appendChild(tdRank);
          tr.appendChild(tdName);
          tr.appendChild(tdCar);
          tr.appendChild(tdTime);
          tbody.appendChild(tr);
        });

        table.appendChild(tbody);
        lbBody.textContent = "";
        lbBody.appendChild(table);
      }

      async function loadLeaderboard(track) {
        activeTrack = track;
        const mySeq = ++requestSeq;
        renderSkeleton();

        try {
          const res = await fetch(`${API_BASE}/api/leaderboard/${encodeURIComponent(track)}`, {
            cache: "no-store",
          });
          if (!res.ok) throw new Error("HTTP " + res.status);
          const data = await res.json();
          if (mySeq !== requestSeq) return;
          const entries = Array.isArray(data.entries) ? data.entries : [];
          renderLeaderboard(entries);
          const now = new Date();
          lbUpdated.textContent = `Updated ${now.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}`;
        } catch {
          if (mySeq !== requestSeq) return;
          renderMessage("Could not reach the leaderboard server right now.", true);
          lbUpdated.textContent = "Server unreachable";
        }
      }

      for (const tab of lbTabs) {
        tab.addEventListener("click", () => {
          const track = tab.getAttribute("data-track");
          if (!track || track === activeTrack) return;
          for (const t of lbTabs) t.setAttribute("aria-selected", String(t === tab));
          for (const t of lbTabs) t.tabIndex = t === tab ? 0 : -1;
          loadLeaderboard(track);
        });
      }

      lbRefresh.addEventListener("click", () => loadLeaderboard(activeTrack));

      enableTabKeys(lbTabs);
      loadLeaderboard(activeTrack);
    })();
