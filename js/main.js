/*
 * Mounts the library. These settings were the design's tweak panel;
 * change a value here to restyle the room.
 */
(function () {
  'use strict';

  var settings = {
    wall: '#EFE5D6',      // room: wall tone (#EFE5D6, #E9E6DA, #F1E2DA, #E6DACB)
    wood: '#C9A27A',      // room: shelf wood (#C9A27A, #B58B63, #D9BE9C, #9C7656)
    showLight: true,      // room: window light on the wall
    showObjects: true,    // room: vase, pots and spare spines between the books
    entrance: true,       // motion: books drop onto the shelf on arrival
    glide: 0.1,           // motion: scroll easing, 0.04 (slow) to 0.25 (snappy)
    paper: '#F5EEE2',     // books: page tone (#F5EEE2, #FAF6EE, #EFE4CF)
    turnSpeed: 1.1        // books: seconds per page turn, 0.6 to 2.2
  };

  Templ.mount(
    new Library(settings),
    document.getElementById('library-template'),
    document.getElementById('app')
  );
})();
