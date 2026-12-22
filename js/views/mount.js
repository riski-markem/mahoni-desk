'use strict';

function mountView(markup) {
  var template = document.createElement('template');
  template.innerHTML = markup.trim();
  document.currentScript.replaceWith(template.content);
}
