// Toh Tours Yucatán : petit script partagé
// (menu, apparitions, détails des circuits, activités à la carte, vos envies, défilement des avis)
(function () {
  var reduit = window.matchMedia("(prefers-reduced-motion: reduce)");

  // Textes affichés par le script, selon la langue de la page (fr, en, es)
  var LANGUE = (document.documentElement.lang || "fr").slice(0, 2);
  var TEXTES = {
    fr: { voir: "Voir les détails", masquer: "Masquer les détails", precedent: "Avis précédent", suivant: "Avis suivant" },
    en: { voir: "See the details", masquer: "Hide the details", precedent: "Previous review", suivant: "Next review" },
    es: { voir: "Ver los detalles", masquer: "Ocultar los detalles", precedent: "Opinión anterior", suivant: "Opinión siguiente" }
  };
  TEXTES = TEXTES[LANGUE] || TEXTES.fr;

  // Menu mobile
  var bouton = document.querySelector(".entete__menu");
  var nav = document.getElementById("nav");
  if (bouton && nav) {
    bouton.addEventListener("click", function () {
      var ouvert = nav.classList.toggle("est-ouvert");
      bouton.setAttribute("aria-expanded", ouvert ? "true" : "false");
    });
  }

  // Sélecteur de langue : menu déroulant (ordinateur)
  document.querySelectorAll(".langues").forEach(function (menu) {
    // Le choix manuel est retenu : la langue de l'appareil ne s'applique plus ensuite
    menu.querySelectorAll("a[hreflang]").forEach(function (lien) {
      lien.addEventListener("click", function () {
        try { localStorage.setItem("tt-langue", lien.getAttribute("hreflang")); } catch (e) {}
      });
    });
    var bouton = menu.querySelector(".langues__bouton");
    if (!bouton) return;
    var basculer = function (ouvrir) {
      menu.classList.toggle("est-ouvert", ouvrir);
      bouton.setAttribute("aria-expanded", ouvrir ? "true" : "false");
    };
    bouton.addEventListener("click", function (e) {
      e.stopPropagation();
      basculer(!menu.classList.contains("est-ouvert"));
    });
    document.addEventListener("click", function (e) { if (!menu.contains(e.target)) basculer(false); });
    menu.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && menu.classList.contains("est-ouvert")) { basculer(false); bouton.focus(); }
    });
    menu.addEventListener("focusout", function (e) { if (!menu.contains(e.relatedTarget)) basculer(false); });
  });

  // Circuits : « Voir les détails » déroule la description et le programme
  document.querySelectorAll(".circuit__basculer").forEach(function (b) {
    var zone = document.getElementById(b.getAttribute("aria-controls"));
    var libelle = b.querySelector("span");
    b.addEventListener("click", function () {
      var ouvert = zone.classList.toggle("est-ouvert");
      b.setAttribute("aria-expanded", ouvert ? "true" : "false");
      libelle.textContent = ouvert ? TEXTES.masquer : TEXTES.voir;
    });
  });

  // Activités à la carte
  var carte = document.querySelector("[data-carte]");
  if (carte) {
    var items = carte.querySelectorAll(".carte__item");
    var photos = carte.querySelectorAll(".carte__scene img");
    var ordinateur = window.matchMedia("(min-width: 861px)");
    var survol = window.matchMedia("(hover: hover) and (min-width: 861px)");

    var montrer = function (index) {
      items.forEach(function (item, i) {
        var actif = i === index;
        item.classList.toggle("est-active", actif);
        item.querySelector(".carte__bouton").setAttribute("aria-expanded", actif ? "true" : "false");
      });
      photos.forEach(function (photo, i) {
        photo.classList.toggle("est-active", i === index);
      });
    };

    items.forEach(function (item, i) {
      item.querySelector(".carte__bouton").addEventListener("click", function () {
        // Un second appui referme l'activité (sauf sur ordinateur, où une photo reste affichée)
        if (item.classList.contains("est-active") && !ordinateur.matches) {
          montrer(-1);
        } else {
          montrer(i);
        }
      });
      item.addEventListener("mouseenter", function () {
        if (survol.matches) montrer(i);
      });
    });

    // Sur ordinateur, la première activité est ouverte pour que la grande photo ne soit pas vide.
    // Sur téléphone, tout est replié : seuls le titre et la durée s'affichent.
    if (ordinateur.matches) montrer(0);
  }

  // Avis : les cartes défilent seules vers la gauche, en boucle.
  // On peut aussi les faire glisser (souris, doigt, pavé tactile) ou utiliser les flèches.
  document.querySelectorAll("[data-defilement]").forEach(function (bande) {
    var piste = bande.querySelector(".avis__piste");
    var originales = Array.prototype.slice.call(piste.children);
    var ecart = parseFloat(getComputedStyle(piste).columnGap) || 0;
    var pas = originales[0].getBoundingClientRect().width + ecart;
    var serie = 0;
    originales.forEach(function (c) { serie += c.getBoundingClientRect().width + ecart; });
    // Copies des avis : assez pour pouvoir glisser d'une série dans les deux sens sans voir de bord
    var copies = 0;
    while ((copies < 2 || piste.scrollWidth < serie * 2 + window.innerWidth + 200) && copies < 8) {
      originales.forEach(function (carteAvis) {
        var copie = carteAvis.cloneNode(true);
        copie.setAttribute("aria-hidden", "true");
        piste.appendChild(copie);
      });
      copies++;
    }
    bande.classList.add("est-anime");

    // Flèches précédent / suivant
    var icones = document.querySelector('use[href*="icones.svg"]');
    var sprite = icones ? icones.getAttribute("href").split("#")[0] : "assets/img/icones.svg";
    var commandes = document.createElement("div");
    commandes.className = "conteneur avis__commandes";
    commandes.innerHTML =
      '<button type="button" class="avis__fleche avis__fleche--precedent" aria-label="' + TEXTES.precedent + '"><svg aria-hidden="true"><use href="' + sprite + '#fleche"/></svg></button>' +
      '<button type="button" class="avis__fleche" aria-label="' + TEXTES.suivant + '"><svg aria-hidden="true"><use href="' + sprite + '#fleche"/></svg></button>';
    bande.parentNode.insertBefore(commandes, bande.nextSibling);

    var pos = serie;          // position voulue (en pixels, avec décimales)
    var cible = null;         // destination d'un clic sur une flèche
    var survol = false, saisi = false, attente = 0;
    bande.scrollLeft = pos;

    // Garde la position dans la série du milieu : la boucle ne se voit pas
    var boucler = function () {
      var decalage = 0;
      if (pos < serie * 0.5) decalage = serie;
      else if (pos > serie * 1.5) decalage = -serie;
      if (decalage) { pos += decalage; if (cible !== null) cible += decalage; }
      return decalage;
    };
    var placer = function () { bande.scrollLeft = pos; };
    var patienter = function (ms) { attente = performance.now() + ms; };

    commandes.querySelectorAll(".avis__fleche").forEach(function (f, i) {
      f.addEventListener("click", function () {
        var depart = cible !== null ? cible : pos;
        cible = depart + (i === 0 ? -pas : pas);
        if (reduit.matches) { pos = cible; cible = null; boucler(); placer(); }
        patienter(5000);
      });
    });

    bande.addEventListener("mouseenter", function () { survol = true; });
    bande.addEventListener("mouseleave", function () { survol = false; });

    // Défilement par l'utilisateur (doigt, pavé tactile, molette horizontale)
    bande.addEventListener("scroll", function () {
      if (Math.abs(bande.scrollLeft - pos) > 2) {
        pos = bande.scrollLeft; cible = null;
        if (boucler()) placer();
        patienter(3000);
      }
    }, { passive: true });

    // Glisser à la souris
    var departX = 0, departPos = 0, glisse = false;
    bande.addEventListener("pointerdown", function (e) {
      if (e.pointerType !== "mouse" || e.button !== 0) return;
      saisi = true; glisse = false; cible = null;
      departX = e.clientX; departPos = pos;
      bande.classList.add("est-saisi");
    });
    window.addEventListener("pointermove", function (e) {
      if (!saisi) return;
      var dx = e.clientX - departX;
      if (Math.abs(dx) > 4) glisse = true;
      if (!glisse) return;
      e.preventDefault();
      pos = departPos - dx;
      departPos += boucler();
      placer();
    });
    window.addEventListener("pointerup", function () {
      if (!saisi) return;
      saisi = false;
      bande.classList.remove("est-saisi");
      patienter(3000);
    });
    // Après un glissement, le relâchement ne doit pas compter comme un clic
    bande.addEventListener("click", function (e) {
      if (glisse) { e.preventDefault(); e.stopPropagation(); glisse = false; }
    }, true);
    bande.addEventListener("dragstart", function (e) { e.preventDefault(); });

    var avant = performance.now();
    var tic = function (t) {
      var dt = Math.min(t - avant, 100);
      avant = t;
      if (!saisi) {
        if (cible !== null) {
          pos += (cible - pos) * Math.min(1, dt / 90);
          if (Math.abs(cible - pos) < 0.5) { pos = cible; cible = null; }
          boucler(); placer();
        } else if (!reduit.matches && !survol && t > attente && !bande.classList.contains("est-en-pause") && !bande.contains(document.activeElement)) {
          pos += dt * 0.03;   // 30 pixels par seconde
          boucler(); placer();
        }
      }
      requestAnimationFrame(tic);
    };
    requestAnimationFrame(tic);
  });

  // Apparition progressive des sections et des cartes au défilement
  var aApparaitre = document.querySelectorAll("[data-apparition]");
  if ("IntersectionObserver" in window) {
    aApparaitre.forEach(function (el) {
      // Décalage léger entre éléments voisins (cartes d'une même rangée)
      var freres = Array.prototype.filter.call(el.parentElement.children, function (c) { return c.hasAttribute("data-apparition"); });
      el.style.setProperty("--rang", Math.min(freres.indexOf(el), 3));
    });
    var observateur = new IntersectionObserver(function (entrees) {
      entrees.forEach(function (e) {
        if (e.isIntersecting) { e.target.classList.add("est-visible"); observateur.unobserve(e.target); }
      });
    }, { rootMargin: "0px 0px -8% 0px", threshold: 0.12 });
    aApparaitre.forEach(function (el) { observateur.observe(el); });
  } else {
    aApparaitre.forEach(function (el) { el.classList.add("est-visible"); });
  }

  // En-tête qui se resserre une fois la page défilée
  var entete = document.querySelector(".entete");
  if (entete) {
    var majEntete = function () { entete.classList.toggle("est-compacte", window.scrollY > 24); };
    window.addEventListener("scroll", majEntete, { passive: true });
    majEntete();
  }

  // Vos envies : la grande photo change selon l'envie survolée (ou touchée sur téléphone)
  document.querySelectorAll("[data-envies]").forEach(function (bloc) {
    var boutons = bloc.querySelectorAll(".envies__bouton");
    var vues = bloc.querySelectorAll(".envies__scene > *");
    var choisir = function (i) {
      boutons.forEach(function (b, j) { b.setAttribute("aria-pressed", i === j ? "true" : "false"); });
      vues.forEach(function (v, j) { v.classList.toggle("est-active", i === j); });
    };
    boutons.forEach(function (b, i) {
      b.addEventListener("click", function () { choisir(i); });
      b.addEventListener("mouseenter", function () { if (window.matchMedia("(hover: hover)").matches) choisir(i); });
      b.addEventListener("focus", function () { choisir(i); });
    });
    choisir(0);
  });

  // Itinéraire : le nom de l'étape apparaît au survol (ou au toucher) de son numéro sur la carte
  document.querySelectorAll("[data-itineraire]").forEach(function (bloc) {
    var carte = bloc.querySelector(".itin__carte");
    var pins = bloc.querySelectorAll(".itin__pin");
    var marques = bloc.querySelectorAll(".itin__pin, .itin__point");
    var etiquette = bloc.querySelector(".itin__etiquette");
    var vb = carte.viewBox.baseVal;
    pins.forEach(function (pin, i) { pin.style.setProperty("--i", i); });
    var montrer = function (pin) {
      var n = pin ? pin.dataset.etape : null;
      marques.forEach(function (m) { m.classList.toggle("est-actif", m.dataset.etape === n); });
      if (!pin) { etiquette.classList.remove("est-visible"); return; }
      var x = parseFloat(pin.style.getPropertyValue("--x")), y = parseFloat(pin.style.getPropertyValue("--y"));
      var px = x / vb.width * 100;
      etiquette.textContent = pin.dataset.nom;
      etiquette.style.setProperty("--ex", Math.min(Math.max(px, 14), 86) + "%");
      etiquette.style.setProperty("--ey", (y / vb.height * 100) + "%");
      etiquette.classList.add("est-visible");
    };
    var survol = window.matchMedia("(hover: hover)");
    pins.forEach(function (pin) {
      pin.addEventListener("mouseenter", function () { if (survol.matches) montrer(pin); });
      pin.addEventListener("mouseleave", function () { if (survol.matches) montrer(null); });
      pin.addEventListener("focus", function () { montrer(pin); });
      pin.addEventListener("blur", function () { montrer(null); });
      pin.addEventListener("click", function (e) { e.stopPropagation(); montrer(pin); });
      pin.addEventListener("keydown", function (e) { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); montrer(pin); } });
    });
    document.addEventListener("click", function () { if (!survol.matches) montrer(null); });
  });

  // Excursions : carte d'accès à Yalcobá (trajets qui se dessinent, temps au survol)
  document.querySelectorAll("[data-trajets]").forEach(function (bloc) {
    var carte = bloc.querySelector(".trajets__carte");
    var etiquette = bloc.querySelector(".trajets__etiquette");
    var boutons = bloc.querySelectorAll(".trajets__lieu");
    var marques = bloc.querySelectorAll("[data-lieu]");
    var vb = carte.viewBox.baseVal;
    var montrer = function (lieu) {

      marques.forEach(function (m) { m.classList.toggle("est-actif", m.dataset.lieu === lieu); });
      if (!lieu) { etiquette.classList.remove("est-visible"); return; }
      var b = bloc.querySelector('.trajets__lieu[data-lieu="' + lieu + '"]');
      var px = (parseFloat(b.dataset.x) - vb.x) / vb.width * 100;
      etiquette.textContent = b.querySelector(".trajets__nom").textContent + " · " + b.querySelector(".trajets__temps").textContent;
      etiquette.style.setProperty("--ex", Math.min(Math.max(px, 16), 84) + "%");
      etiquette.style.setProperty("--ey", ((parseFloat(b.dataset.y) - vb.y) / vb.height * 100) + "%");
      etiquette.classList.add("est-visible");
    };
    var survol = window.matchMedia("(hover: hover)");
    var relier = function (el, lieu) {
      el.addEventListener("mouseenter", function () { if (survol.matches) montrer(lieu); });
      el.addEventListener("mouseleave", function () { if (survol.matches) montrer(null); });
      el.addEventListener("click", function (e) { e.stopPropagation(); montrer(lieu); });
    };
    boutons.forEach(function (b) {
      relier(b, b.dataset.lieu);
      b.addEventListener("focus", function () { montrer(b.dataset.lieu); });
      b.addEventListener("blur", function () { montrer(null); });
    });
    bloc.querySelectorAll(".trajets__ville").forEach(function (v) { relier(v, v.dataset.lieu); });
    document.addEventListener("click", function () { if (!survol.matches) montrer(null); });
    if ("IntersectionObserver" in window) {
      var obs = new IntersectionObserver(function (e) {
        if (e[0].isIntersecting) { bloc.classList.add("est-trace"); obs.disconnect(); }
      }, { threshold: 0.3 });
      obs.observe(carte);
    } else { bloc.classList.add("est-trace"); }
  });

  // Les avis ne défilent que lorsqu'ils sont à l'écran
  if ("IntersectionObserver" in window) {
    var obsAvis = new IntersectionObserver(function (entrees) {
      entrees.forEach(function (e) { e.target.classList.toggle("est-en-pause", !e.isIntersecting); });
    });
    document.querySelectorAll("[data-defilement]").forEach(function (b) { obsAvis.observe(b); });
  }
})();
