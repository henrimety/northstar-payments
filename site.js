(function () {
  "use strict";

  var INTERCHANGE = 0.018;
  var MARKUP_RATE = 0.0025;
  var FIXED_FEE = 0.10;
  var CONTACT_EMAIL = "henrimetty@yahoo.com";

  function toNumber(value) {
    var text = String(value == null ? "" : value).replace(/[$,\s]/g, "");
    var number = Number(text);
    return Number.isFinite(number) ? number : 0;
  }

  function readEstimate(volume, averageSale, currentRatePercent) {
    var v = Math.max(0, toNumber(volume));
    var average = Math.max(1, toNumber(averageSale));
    var rate = Math.max(0, toNumber(currentRatePercent)) / 100;
    var current = v * rate;
    var northstar = v * (INTERCHANGE + MARKUP_RATE) + (v / average) * FIXED_FEE;
    var monthly = current - northstar;
    return {
      volume: v,
      average: average,
      rate: rate * 100,
      current: current,
      northstar: northstar,
      monthly: monthly,
      yearly: monthly * 12
    };
  }

  function formatUSD(value) {
    return "$" + Math.round(value).toLocaleString("en-US");
  }

  function updateHero() {
    var volume = document.getElementById("vol");
    var average = document.getElementById("tix");
    var rate = document.getElementById("rate");
    var save = document.getElementById("save");
    var message = document.getElementById("msg");
    var current = document.getElementById("cur");
    var northstar = document.getElementById("ns");

    if (!volume || !average || !rate) return;

    var result = readEstimate(volume.value, average.value, rate.value);

    if (save) save.textContent = formatUSD(result.yearly);
    if (current) current.textContent = formatUSD(result.current);
    if (northstar) northstar.textContent = formatUSD(result.northstar);
    if (message) {
      message.textContent = result.yearly > 0
        ? "Estimated yearly savings"
        : "Your rate is already low. Send us your statement and we’ll compare it line by line.";
    }
  }

  function updatePricing() {
    var volume = document.getElementById("vol2");
    var average = document.getElementById("tix2");
    var rate = document.getElementById("rate2");
    var output = document.getElementById("save2");

    if (!volume || !average || !rate || !output) return;

    var result = readEstimate(volume.value, average.value, rate.value);
    output.textContent = "Estimated yearly savings: " + formatUSD(result.yearly);
  }

  function bindCalculators() {
    ["vol", "tix", "rate", "vol2", "tix2", "rate2"].forEach(function (id) {
      var input = document.getElementById(id);
      if (!input) return;
      input.addEventListener("input", function () {
        updateHero();
        updatePricing();
      });
    });
    updateHero();
    updatePricing();
  }

  function buildQuoteMailto(data) {
    var subject = "Quote request — " + data.business;
    var body = [
      "Business: " + data.business,
      "Email: " + data.email,
      "Monthly card volume: " + (data.volume ? "$" + data.volume : ""),
      "",
      data.message
    ].join("\n");
    return "mailto:" + CONTACT_EMAIL + "?subject=" + encodeURIComponent(subject) + "&body=" + encodeURIComponent(body);
  }

  function initQuoteForm() {
    var form = document.getElementById("quote-form");
    if (!form) return;

    var fields = {
      name: document.getElementById("q-name"),
      email: document.getElementById("q-email"),
      volume: document.getElementById("q-volume"),
      message: document.getElementById("q-message")
    };
    var note = document.getElementById("form-note");

    function setError(input, message) {
      if (!input) return;
      var error = document.querySelector('[data-error-for="' + input.id + '"]');
      if (message) {
        input.setAttribute("aria-invalid", "true");
        if (error) error.textContent = message;
      } else {
        input.removeAttribute("aria-invalid");
        if (error) error.textContent = "";
      }
    }

    function validate() {
      var firstInvalid = null;
      var name = fields.name.value.trim();
      var email = fields.email.value.trim();
      var volumeRaw = fields.volume.value.trim();

      if (!name) {
        setError(fields.name, "Please enter your business name.");
        firstInvalid = firstInvalid || fields.name;
      } else {
        setError(fields.name, "");
      }

      if (!email) {
        setError(fields.email, "Please enter your email address.");
        firstInvalid = firstInvalid || fields.email;
      } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        setError(fields.email, "Please enter a valid email address.");
        firstInvalid = firstInvalid || fields.email;
      } else {
        setError(fields.email, "");
      }

      if (volumeRaw !== "") {
        var volume = Number(volumeRaw);
        if (!Number.isFinite(volume) || volume < 0) {
          setError(fields.volume, "Please enter a monthly volume of $0 or more.");
          firstInvalid = firstInvalid || fields.volume;
        } else {
          setError(fields.volume, "");
        }
      } else {
        setError(fields.volume, "");
      }

      if (fields.message.value.length > 1000) {
        setError(fields.message, "Please keep your message under 1,000 characters.");
        firstInvalid = firstInvalid || fields.message;
      } else {
        setError(fields.message, "");
      }

      return firstInvalid;
    }

    form.addEventListener("submit", function (event) {
      event.preventDefault();
      var invalid = validate();
      if (invalid) {
        invalid.focus();
        return;
      }

      var data = new FormData(form);
      var mailto = buildQuoteMailto({
        business: String(data.get("business_name") || "").trim(),
        email: String(data.get("email") || "").trim(),
        volume: String(data.get("monthly_volume") || "").trim(),
        message: String(data.get("message") || "").trim()
      });

      if (note) {
        note.textContent = "Opening your email app… If it doesn’t open, email henrimetty@yahoo.com.";
      }
      window.location.href = mailto;
    });

    Object.keys(fields).forEach(function (key) {
      fields[key].addEventListener("input", function () {
        setError(fields[key], "");
      });
    });
  }

  function initCodeTabs() {
    var tabs = Array.prototype.slice.call(document.querySelectorAll("[data-code-tab]"));
    if (!tabs.length) return;

    function activate(tab) {
      tabs.forEach(function (candidate) {
        var isTarget = candidate === tab;
        candidate.classList.toggle("on", isTarget);
        candidate.setAttribute("aria-selected", String(isTarget));
      });
      ["curl", "node"].forEach(function (name) {
        var panel = document.getElementById("code-" + name);
        if (panel) panel.hidden = name !== tab.dataset.codeTab;
      });
    }

    tabs.forEach(function (tab) {
      tab.addEventListener("click", function () {
        activate(tab);
      });
      tab.addEventListener("keydown", function (event) {
        if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") return;
        event.preventDefault();
        var index = tabs.indexOf(tab);
        var next = event.key === "ArrowRight" ? (index + 1) % tabs.length : (index - 1 + tabs.length) % tabs.length;
        activate(tabs[next]);
        tabs[next].focus();
      });
    });
  }

  function initMobileMenu() {
    var button = document.getElementById("menu-btn");
    var nav = document.getElementById("mobile-nav");
    if (!button || !nav) return;

    function setOpen(open) {
      button.setAttribute("aria-expanded", String(open));
      button.setAttribute("aria-label", open ? "Close menu" : "Open menu");
      nav.classList.toggle("open", open);
    }

    button.addEventListener("click", function () {
      setOpen(button.getAttribute("aria-expanded") !== "true");
    });

    nav.querySelectorAll("a").forEach(function (link) {
      link.addEventListener("click", function () {
        setOpen(false);
      });
    });

    window.addEventListener("resize", function () {
      if (window.innerWidth > 900) setOpen(false);
    });
  }

  function initDialogs() {
    document.querySelectorAll("[data-dialog]").forEach(function (button) {
      button.addEventListener("click", function () {
        var dialog = document.getElementById(button.dataset.dialog + "-dialog");
        if (dialog && typeof dialog.showModal === "function") {
          dialog.showModal();
        }
      });
    });

    document.querySelectorAll("[data-close-dialog]").forEach(function (button) {
      button.addEventListener("click", function () {
        var dialog = button.closest("dialog");
        if (dialog) dialog.close();
      });
    });

    document.querySelectorAll("dialog").forEach(function (dialog) {
      dialog.addEventListener("click", function (event) {
        if (event.target === dialog) dialog.close();
      });
    });
  }

  function initYear() {
    var year = document.getElementById("year");
    if (year) year.textContent = String(new Date().getFullYear());
  }

  function init() {
    bindCalculators();
    initQuoteForm();
    initCodeTabs();
    initMobileMenu();
    initDialogs();
    initYear();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }

  // Small test hook for the prototype's quote mailto math.
  window.NorthStarSite = {
    estimate: readEstimate,
    buildQuoteMailto: buildQuoteMailto
  };
})();