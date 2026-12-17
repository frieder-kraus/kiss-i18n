// Sonderfälle von Sprachcode -> Ländercode für die Flagge
const localeToCountryMap = {
	en: "GB", // oder 'US'
	ja: "JP",
	ko: "KR",
	zh: "CN",
	cs: "CZ",
	da: "DK",
	el: "GR",
	sv: "SE",
	uk: "UA",
};

function getFlagEmoji(localeCode) {
	// Nimm nur den ersten Teil (falls z.B. "de-DE" übergeben wird)
	const baseCode = localeCode.split("-")[0].toLowerCase();

	// Prüfe, ob es ein Sonderfall ist, sonst nimm den Code selbst (z.B. "de" -> "DE")
	const countryCode = localeToCountryMap[baseCode] || baseCode.toUpperCase();

	return countryCode
		.split("")
		.map((char) => String.fromCodePoint(char.charCodeAt(0) + 127397))
		.join("");
}

function initCountrySelect(selector, countries, currentLocale = null) {
	const container = document.querySelector(selector);
	if (!container || !Array.isArray(countries)) return;

	const button = container.querySelector(".select-button");
	const selectedValue = container.querySelector(".selected-value");
	const dropdown = container.querySelector(".select-dropdown");

	dropdown.innerHTML = "";

	countries.forEach((item) => {
		const flag = getFlagEmoji(item.code);

		// Ersten Buchstaben des Labels großschreiben (falls Intl.DisplayNames es klein liefert, z.B. "français" -> "Français")
		const formattedLabel =
			item.label.charAt(0).toUpperCase() + item.label.slice(1);

		const li = document.createElement("li");
		li.setAttribute("role", "option");
		li.dataset.value = item.code;
		li.innerHTML = `<span class="flag">${flag}</span> <span>${formattedLabel}</span>`;

		// Aktive Sprache vorauswählen
		if (
			currentLocale &&
			item.code.toLowerCase() === currentLocale.toLowerCase()
		) {
			selectedValue.innerHTML = `<span class="flag">${flag}</span> ${formattedLabel}`;
			li.setAttribute("aria-selected", "true");
		}

		li.addEventListener("click", () => {
			selectedValue.innerHTML = `<span class="flag">${flag}</span> ${formattedLabel}`;
			dropdown
				.querySelectorAll("li")
				.forEach((el) => el.removeAttribute("aria-selected"));
			li.setAttribute("aria-selected", "true");
			toggleDropdown(false);
			container.dispatchEvent(new CustomEvent("change", { detail: item }));
		});

		dropdown.appendChild(li);
	});

	function toggleDropdown(forceState) {
		const isOpen = forceState !== undefined ? forceState : dropdown.hidden;
		dropdown.hidden = !isOpen;
		button.setAttribute("aria-expanded", isOpen);
	}

	button.addEventListener("click", () => toggleDropdown());

	document.addEventListener("click", (e) => {
		if (!container.contains(e.target)) {
			toggleDropdown(false);
		}
	});
}
