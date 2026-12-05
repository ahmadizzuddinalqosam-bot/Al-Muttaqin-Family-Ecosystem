/**
 * ============================================================================
 * AL MUTTAQIN FAMILY ECOSYSTEM — CENTRALIZED NAVIGATION ENGINE (v1.0)
 * ============================================================================
 * Single Source of Truth untuk bilah pintasan lintas-portal (6 Portal)
 * dan tautan 5 Pilar di Footer seluruh web Majelis Ta'lim Al Muttaqin.
 *
 * CARA KERJA "ZERO RE-UPLOAD":
 * - File ini di-host di repo Al-Muttaqin-Family-Ecosystem/ecosystem-nav.js
 * - Seluruh 6 portal (Induk, Kids, Brothers, Sisters, Mothers, Fathers)
 *   memuat file ini secara otomatis.
 * - Jika di masa depan ada pembaruan versi, status, atau penambahan portal baru,
 *   cukup ubah 1 file ini — semua 6 portal langsung ikut tersinkron otomatis!
 * ============================================================================
 */
(function (global) {
  'use strict';

  var ECO_BASE = 'https://ahmadizzuddinalqosam-bot.github.io/Al-Muttaqin-Family-Ecosystem/';
  var KIDS_BASE = 'https://ahmadizzuddinalqosam-bot.github.io/al-muttaqin-kids/';

  var PORTALS = [
    {
      id: 'induk',
      shortLabel: '🏛️ Portal Induk',
      fullLabel: 'Portal Induk • Family Ecosystem',
      relHref: 'index.html',
      absHref: ECO_BASE,
      status: 'LIVE',
      version: 'v2.6',
      isInduk: true
    },
    {
      id: 'kids',
      shortLabel: 'Kids',
      fullLabel: '01. Al Muttaqin Kids',
      relHref: KIDS_BASE,
      absHref: KIDS_BASE,
      status: 'LIVE',
      version: 'v8.3',
      external: true
    },
    {
      id: 'brothers',
      shortLabel: 'Brothers',
      fullLabel: '02. Al Muttaqin Brothers',
      relHref: 'al-muttaqin-brothers.html',
      absHref: ECO_BASE + 'al-muttaqin-brothers.html',
      status: 'LIVE',
      version: 'v1.0'
    },
    {
      id: 'sisters',
      shortLabel: 'Sisters',
      fullLabel: '03. Al Muttaqin Sisters',
      relHref: 'al-muttaqin-sisters.html',
      absHref: ECO_BASE + 'al-muttaqin-sisters.html',
      status: 'LIVE',
      version: 'v1.0'
    },
    {
      id: 'mothers',
      shortLabel: 'Mothers',
      fullLabel: '04. Al Muttaqin Mothers',
      relHref: 'al-muttaqin-mothers.html',
      absHref: ECO_BASE + 'al-muttaqin-mothers.html',
      status: 'LIVE',
      version: 'v2.3'
    },
    {
      id: 'fathers',
      shortLabel: 'Fathers',
      fullLabel: '05. Al Muttaqin Fathers',
      relHref: 'al-muttaqin-fathers.html',
      absHref: ECO_BASE + 'al-muttaqin-fathers.html',
      status: 'LIVE',
      version: 'v2.4'
    }
  ];

  function detectCurrentPortal() {
    var nav = document.querySelector('.eco-switcher-bar[data-current-portal]');
    if (nav) {
      var attr = (nav.getAttribute('data-current-portal') || '').toLowerCase().trim();
      if (attr) return attr;
    }
    var href = (global.location && global.location.href ? global.location.href : '').toLowerCase();
    var path = (global.location && global.location.pathname ? global.location.pathname : '').toLowerCase();
    if (href.indexOf('al-muttaqin-kids') !== -1 || path.indexOf('/kids/') !== -1) return 'kids';
    if (path.indexOf('al-muttaqin-brothers') !== -1) return 'brothers';
    if (path.indexOf('al-muttaqin-sisters') !== -1) return 'sisters';
    if (path.indexOf('al-muttaqin-mothers') !== -1) return 'mothers';
    if (path.indexOf('al-muttaqin-fathers') !== -1) return 'fathers';
    return 'induk';
  }

  function resolveHref(portal, currentId) {
    if (currentId === 'kids') {
      return portal.id === 'kids' ? '#top' : portal.absHref;
    }
    if (portal.external) return portal.absHref;
    return portal.relHref;
  }

  function renderSwitcherBar() {
    var currentId = detectCurrentPortal();
    var containers = document.querySelectorAll('.eco-switcher-links');
    if (!containers.length) return;

    containers.forEach(function (container) {
      var html = '';
      PORTALS.forEach(function (p) {
        var isCurrent = p.id === currentId;
        var href = resolveHref(p, currentId);
        var cls = 'eco-pill';
        if (isCurrent) cls += ' current';
        else if (p.isInduk && currentId === 'kids') cls += ' induk-btn';
        if (p.status !== 'LIVE') cls += ' soon';

        var targetAttr = '';
        if (!isCurrent && ((currentId === 'kids' && p.id !== 'kids') || (currentId !== 'kids' && p.external))) {
          targetAttr = ' target="_blank" rel="noopener"';
        }

        var titleText = p.fullLabel + ' (' + p.status + ' ' + p.version + ')';
        if (isCurrent) {
          html += '<span class="' + cls + '" aria-current="page" title="' + titleText + '">' + p.shortLabel + '</span>';
        } else {
          var suffix = targetAttr ? ' ↗' : '';
          var label = p.isInduk && currentId === 'kids' ? '🏛️ Portal Induk ↗' : (p.shortLabel + suffix);
          html += '<a class="' + cls + '" href="' + href + '"' + targetAttr + ' title="' + titleText + '">' + label + '</a>';
        }
      });
      container.innerHTML = html;
    });

    // Also sync any centralized footer pillar lists if marked
    var footerLists = document.querySelectorAll('[data-eco-footer-pillars]');
    if (footerLists.length) {
      footerLists.forEach(function (ul) {
        var fHtml = '';
        PORTALS.forEach(function (p) {
          var isCurrent = p.id === currentId;
          var href = resolveHref(p, currentId);
          var targetAttr = (!isCurrent && ((currentId === 'kids' && p.id !== 'kids') || (currentId !== 'kids' && p.external)))
            ? ' target="_blank" rel="noopener"'
            : '';
          fHtml += '<li><a href="' + href + '"' + targetAttr + '>' + p.fullLabel + ' (' + p.version + ')</a></li>';
        });
        ul.innerHTML = fHtml;
      });
    }
  }

  global.AL_MUTTAQIN_ECOSYSTEM_NAV = {
    version: '1.0',
    baseEcosystemUrl: ECO_BASE,
    baseKidsUrl: KIDS_BASE,
    portals: PORTALS,
    render: renderSwitcherBar
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', renderSwitcherBar);
  } else {
    renderSwitcherBar();
  }
})(window);
