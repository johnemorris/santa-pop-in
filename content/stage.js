// Santa Pop-In content script: The Shadow DOM stage Santa performs on, its CSS, and element helpers.
// Content scripts share one isolated world, so top-level names here are
// visible to the other content/*.js files (see manifest.json for load order).

// ------------------------------------------------------------------- stage
let host, root, layer;

const CSS = `
  :host { all: initial; }
  .layer { position: fixed; inset: 0; pointer-events: none; overflow: hidden; }
  .layer.suspended * { animation-play-state: paused !important; }
  .actor { position: fixed; left: 0; will-change: transform; z-index: 2; }
  img, svg { display: block; max-width: none; max-height: none; user-select: none;
             -webkit-user-drag: none; border: 0; }
  .click { pointer-events: auto; cursor: pointer; }
  .waddle { animation: waddle 0.62s cubic-bezier(.45,0,.55,1) infinite; transform-origin: 50% 100%; }
  .santa-leg { position: absolute; height: auto; transform-origin: 50% 6%; animation: santaStride .46s ease-in-out infinite; }
  .santa-leg.far { filter: brightness(.72); animation-delay: -.23s; }
  @keyframes santaStride { 0%, 100% { transform: rotate(-38deg); } 50% { transform: rotate(34deg); } }
  .gallop { animation: gallop 0.36s ease-in-out infinite; transform-origin: 60% 80%; }
  .bob    { animation: bob 3.4s ease-in-out infinite; }
  /* The snow cloud conceals itself on hover so the page shows through;
     clicks and drags still land on it. */
  .actor.cloudy { cursor: grab; }
  .actor.cloudy.dragging { cursor: grabbing; }
  .actor.cloudy .bob { transition: opacity .25s ease; }
  .actor.cloudy:hover .bob { opacity: .14; }
  .rumble { animation: rumble 0.09s linear infinite; }
  .sway   { animation: sway 2.2s ease-in-out infinite; transform-origin: 50% 0%; }
  .sign-rock { animation: signRock 2.6s ease-in-out infinite; transform-origin: 50% 100%; }
  @keyframes waddle {
    0%, 100% { transform: translateY(0) rotate(-3deg) scale(1.01, .99); }
    25%      { transform: translateY(-7px) rotate(0deg) scale(.99, 1.02); }
    50%      { transform: translateY(0) rotate(3deg) scale(1.01, .99); }
    75%      { transform: translateY(-7px) rotate(0deg) scale(.99, 1.02); }
  }
  @keyframes gallop {
    0%, 100% { transform: translateY(0) rotate(0); }
    50%      { transform: translateY(-5px) rotate(-1deg); }
  }
  @keyframes bob {
    0%, 100% { transform: translateY(0) scale(1); }
    50%      { transform: translateY(-6px) scale(1.03, .98); }
  }
  @keyframes rumble {
    0%, 100% { transform: translate(0, 0); }
    50%      { transform: translate(.6px, -.5px); }
  }
  @keyframes sway {
    0%, 100% { transform: rotate(-4.5deg); }
    50%      { transform: rotate(4.5deg); }
  }
  @keyframes signRock {
    0%, 100% { transform: rotate(-1.6deg); }
    50%      { transform: rotate(1.6deg); }
  }
  .shadow { position: absolute; left: 12%; right: 12%; bottom: -5px; height: 10px;
            border-radius: 50%; background: radial-gradient(closest-side, rgba(20,30,50,.28), transparent);
            pointer-events: none; }
  .note { position: fixed; font: 700 20px/1 system-ui, sans-serif; color: #c1121f;
          text-shadow: 0 1px 2px rgba(0,0,0,.25); pointer-events: none; z-index: 4; }
  .spark { position: fixed; width: 6px; height: 6px; pointer-events: none; z-index: 1;
           background: radial-gradient(closest-side, #fff8d6, rgba(255,215,90,.8) 45%, transparent);
           border-radius: 50%; }
  .spark.gold { width: 8px; height: 8px;
                background: radial-gradient(closest-side, #fffef0, rgba(255,215,64,.95) 50%, transparent); }
  .glitter { position: fixed; pointer-events: none; z-index: 5; will-change: transform, opacity; }
  .glitter.star { clip-path: polygon(50% 0%, 62% 38%, 100% 50%, 62% 62%, 50% 100%, 38% 62%, 0% 50%, 38% 38%); }
  .glitter.shard { border-radius: 2px; }
  .glitter.dot { border-radius: 50%; }
  .glitter.stripe {
    border-radius: 2px;
    background: repeating-linear-gradient(45deg, #ffffff 0 3px, #d62828 3px 6px);
  }
  .rig { position: relative; display: block; }
  .rig-sizer { width: 100%; height: auto; visibility: hidden; pointer-events: none; }
  .rig-part { position: absolute; inset: 0; width: 100%; height: 100%; will-change: transform; }

  /* Walking Santa: legs cross front-to-back & back-to-front under the coat hem */
  .rig-walk .leg-back {
    clip-path: polygon(22% 70%, 58.5% 70%, 58.5% 100%, 22% 100%);
    transform-origin: 48% 72%;
  }
  .rig-walk .leg-front {
    clip-path: polygon(58.5% 70%, 100% 70%, 100% 100%, 58.5% 100%);
    transform-origin: 67% 72%;
  }
  .rig-walk .torso {
    clip-path: polygon(0% 0%, 100% 0%, 100% 75.5%, 80% 76%, 58% 74%, 28% 72%, 0% 72%);
  }
  .rig-walk.waddle { animation-duration: 0.72s; }
  .rig-walk.waddle .leg-back  { animation: walkBackToFront 0.72s linear infinite; }
  .rig-walk.waddle .leg-front { animation: walkFrontToBack 0.72s linear infinite; }

  /* Santa hanging on the candy cane: legs dangle and kick back and forth */
  .rig-hang .leg-back {
    clip-path: polygon(22% 70%, 58.5% 70%, 58.5% 100%, 22% 100%);
    transform-origin: 48% 72%;
    animation: kickBack 1.15s ease-in-out infinite;
  }
  .rig-hang .leg-front {
    clip-path: polygon(58.5% 70%, 100% 70%, 100% 100%, 58.5% 100%);
    transform-origin: 67% 72%;
    animation: kickFront 1.15s ease-in-out infinite;
  }
  .rig-hang .torso {
    clip-path: polygon(0% 0%, 100% 0%, 100% 75.5%, 80% 76%, 58% 74%, 28% 72%, 0% 72%);
  }
  /* Seated dangle: legs biased forward off the seat, kicking from there. */
  @keyframes kickBack  { 0%, 100% { transform: rotate(-26deg); } 50% { transform: rotate(-6deg); } }
  @keyframes kickFront { 0%, 100% { transform: rotate(-6deg); } 50% { transform: rotate(-26deg); } }
  .wave-arm { animation: waveArm 1.2s ease-in-out infinite alternate; }
  @keyframes waveArm { from { transform: rotate(-9deg); } to { transform: rotate(11deg); } }

  /* Delivery-only Santa: open palms, with the same walking leg rig. */
  .rig-carry .leg-back {
    clip-path: polygon(16% 70%, 45% 70%, 45% 100%, 16% 100%);
    transform-origin: 31% 72%;
  }
  .rig-carry .leg-front {
    clip-path: polygon(45% 70%, 88% 70%, 88% 100%, 45% 100%);
    transform-origin: 65% 72%;
  }
  .rig-carry .torso {
    clip-path: polygon(0% 0%, 100% 0%, 100% 78%, 60% 76%, 30% 74%, 0% 74%);
  }
  .rig-carry.waddle { animation-duration: 0.72s; }
  .rig-carry.waddle .leg-back  { animation: walkBackToFront 0.72s linear infinite; }
  .rig-carry.waddle .leg-front { animation: walkFrontToBack 0.72s linear infinite; }

  /* The same illustrated arms remain in place until the box is down. Then
     the near forearm lowers and the far arm rises from its shoulder to wave.
     The restored coat replaces the torso underneath those moving layers. */
  .rig-carry {
    --near-arm: polygon(42.308% 46.393%, 46.154% 46.393%, 49.038% 47.869%, 51.538% 49.836%, 52.885% 50.000%, 57.692% 50.492%, 60.385% 51.639%, 60.577% 52.623%, 62.308% 52.623%, 65.000% 51.803%, 67.692% 52.459%, 69.808% 53.934%, 70.192% 54.590%, 69.423% 55.738%, 67.115% 56.885%, 63.077% 57.377%, 57.885% 57.541%, 52.692% 56.557%, 50.962% 58.197%, 48.462% 59.344%, 46.154% 59.672%, 43.654% 59.016%, 41.154% 57.377%, 40.000% 54.754%, 40.000% 51.803%);
    --far-arm: polygon(68.077% 36.066%, 70.577% 36.721%, 74.038% 40.328%, 76.923% 43.934%, 80.577% 48.525%, 83.462% 50.000%, 85.000% 51.803%, 85.000% 54.262%, 82.692% 55.574%, 79.038% 56.393%, 75.192% 56.557%, 72.308% 55.738%, 70.192% 54.754%, 70.192% 53.770%, 68.077% 52.787%, 66.346% 50.656%, 66.154% 47.541%, 66.731% 44.098%, 67.115% 41.311%, 67.692% 39.016%);

  }
  .delivery-coat, .delivery-arm, .delivery-upper-arm { visibility: hidden; pointer-events: none; }
  .delivery-upper-arm { clip-path: polygon(28% 31%, 35% 30%, 42% 35%, 46% 43%, 47% 46%, 42% 47%, 40% 49%, 35% 49%, 29% 46%, 26% 40%, 26% 35%); z-index: 3; }
  .delivery-arm.near { clip-path: var(--near-arm); transform-origin: 43% 48%; z-index: 4; }
  .delivery-arm.far { clip-path: var(--far-arm); transform-origin: 68% 38%; z-index: 1; }
  .delivery-arm { transition: transform .5s ease-in-out; }
  .delivery-farewell .delivery-upper-arm, .delivery-farewell .delivery-arm { visibility: visible; }
  .delivery-farewell .torso { z-index: 2; }
  .delivery-farewell .delivery-arm.near { transform: rotate(68deg); }
  .delivery-farewell .delivery-arm.far {
    transform: rotate(-115deg);
    animation: deliveryWave .9s ease-in-out .5s infinite;
  }
  @keyframes deliveryWave { 0%, 100% { transform: rotate(-115deg); } 50% { transform: rotate(-96deg); } }

  /* The carried box shares the rig's motion so it stays seated on his palms. */
  .carried-present { position: absolute; z-index: 2; pointer-events: none; }
  .carried-present .shadow { display: none; }

  /* Leaf-blower Santa: legs cross beneath coat hem & diagonal blower tube */
  .rig-blower .leg-back {
    clip-path: polygon(0% 69%, 36% 69%, 36% 100%, 0% 100%);
    transform-origin: 22% 71%;
  }
  .rig-blower .leg-front {
    clip-path: polygon(34% 72%, 73% 72%, 73% 100%, 34% 100%);
    transform-origin: 46% 73%;
  }
  .rig-blower .torso {
    clip-path: polygon(0% 0%, 100% 0%, 100% 94%, 74% 83%, 58% 76%, 42% 73%, 0% 71%);
  }
  .rig-blower.waddle { animation-duration: 0.58s; }
  .rig-blower.waddle .leg-back  { animation: blowerBackToFront 0.58s linear infinite; }
  .rig-blower.waddle .leg-front { animation: blowerFrontToBack 0.58s linear infinite; }

  /* Classic sleigh reindeer: the same gallop as the full team — extended
     bound gathering into a tuck under the belly, front/hind pairs in
     opposition. Clip geometry measured on the sleigh sprites (all four
     flying poses share the deer's position): hind hip ~(73%, 64%),
     shoulder ~(87%, 66%). The leg clips' top edges run below the rein
     line so the reins stay in the static torso layer and never swing
     with the legs; the torso's bottom edge overlaps the leg tops so the
     hip/shoulder joints stay covered through the swing. */
  .rig-sleigh .leg-back {
    clip-path: polygon(61% 76%, 68% 70%, 75% 66%, 82.5% 64%, 82.5% 100%, 61% 100%);
    transform-origin: 73% 64%;
  }
  .rig-sleigh .leg-front {
    clip-path: polygon(82.5% 66%, 90% 66%, 96% 68%, 100% 68%, 100% 100%, 82.5% 100%);
    transform-origin: 87% 66%;
  }
  .rig-sleigh .torso {
    clip-path: polygon(0% 0%, 100% 0%, 100% 66%, 96% 66%, 90% 65%, 82.5% 64%, 75% 66%, 68% 70%, 62% 78%, 62% 100%, 0% 100%);
  }
  .rig-sleigh.gallop { animation: teamBob 0.46s ease-in-out infinite; }
  .rig-sleigh.gallop .leg-back  { animation: teamGallopHind 0.46s ease-in-out infinite; }
  .rig-sleigh.gallop .leg-front { animation: teamGallopFront 0.46s ease-in-out infinite; }

  /* Full reindeer team (Dec 18-24): each deer gallops from the sprite's
     extended suspension pose into a gathered tuck under the belly. The
     whole team runs IN SYNC — every deer shares the same phase (a real
     team runs in step); within each deer the front and hind pairs stay
     in opposition, and the body bob moves in unison too. */
  .rig-deer .leg-back {
    clip-path: polygon(28% 68%, 54% 68%, 54% 100%, 28% 100%);
    transform-origin: 46% 72%;
  }
  .rig-deer .leg-front {
    clip-path: polygon(64% 66%, 100% 66%, 100% 100%, 64% 100%);
    transform-origin: 72% 70%;
  }
  .rig-deer .torso {
    clip-path: polygon(0% 0%, 100% 0%, 100% 70%, 86% 74%, 72% 76%, 60% 80%, 54% 82%, 46% 84%, 36% 82%, 28% 76%, 0% 70%);
  }
  .rig-deer.gallop { animation: teamBob 0.46s ease-in-out infinite; }
  .rig-deer.gallop .leg-back  { animation: teamGallopHind 0.46s ease-in-out infinite; }
  .rig-deer.gallop .leg-front { animation: teamGallopFront 0.46s ease-in-out infinite; }
  /* Rudolph's glowing nose: a soft red halo with a hot core, centered
     on the sprite nose (~92% x, ~40% y), gently pulsing. Screen blend
     spills the light onto the muzzle; the rig's bob carries it. */
  .rudolph-glow {
    position: absolute; left: 92%; top: 40%; width: 54%; aspect-ratio: 1;
    transform: translate(-50%, -50%); border-radius: 50%;
    background: radial-gradient(circle, rgba(255,120,90,.95) 0%, rgba(255,60,40,.75) 16%, rgba(255,35,25,.38) 38%, rgba(255,30,20,.14) 58%, rgba(255,30,20,0) 74%);
    mix-blend-mode: screen; pointer-events: none; z-index: 5;
    animation: rudolphPulse 1.2s ease-in-out infinite;
  }
  @keyframes rudolphPulse {
    0%, 100% { opacity: .72; scale: .9; }
    50% { opacity: 1; scale: 1.1; }
  }
  @keyframes teamGallopFront {
    0%, 100% { transform: rotate(0deg); }
    50%      { transform: translate(-2%, -3%) rotate(34deg); }
  }
  @keyframes teamGallopHind {
    0%, 100% { transform: rotate(0deg); }
    50%      { transform: translate(2%, -2%) rotate(-32deg); }
  }
  @keyframes teamBob {
    0%, 100% { transform: translateY(-1.6%); }
    50%      { transform: translateY(1%); }
  }

  /* Team sleigh: Santa holds the reins in one hand; the raised waving arm
     is its own rig layer swinging from the shoulder. Clip geometry measured
     on the big red sleigh sprite: arm spans x 42-51%, y 10-38%, shoulder
     at ~(44%, 36%). The torso clip cuts the arm out so the layer can swing
     without doubling the sleeve. */
  .team-sleigh { position: relative; }
  .team-sleigh .rig { position: absolute; }
  /* Rein lines from the sleigh-front bells to the rear harness rings:
     over the far row, under the near row, so they read as attached. */
  .team-reins { position: absolute; inset: 0; width: 100%; height: 100%; z-index: 2; pointer-events: none; }
  .team-reins path { fill: none; stroke: #9a6224; stroke-width: 0.55; stroke-linecap: round; }
  /* Arc seam (John, Dec 10): the arm/torso boundary is an arc of the
     circle centered on the rotation pivot, so rotating the arm maps
     the seam onto itself — the arm edge always coincides with the
     torso edge and no background gap can open at any wave angle. */
  .rig-teamsleigh .wave-arm {
    clip-path: polygon(36.3% 36.0%, 36.5% 32.8%, 36.9% 29.7%, 37.6% 26.9%, 38.6% 24.4%, 39.7% 22.4%, 41.1% 20.9%, 42.5% 20.0%, 44.0% 19.7%, 45.5% 20.0%, 46.9% 20.9%, 48.3% 22.4%, 49.4% 24.4%, 50.4% 26.9%, 51.1% 29.7%, 51.5% 32.8%, 51.7% 36.0%, 49% 27%, 48% 18%, 47% 10%, 47% 4%, 36.3% 4%);
    transform-origin: 44% 36%;
    z-index: 3;
  }
  .rig-teamsleigh .torso {
    clip-path: polygon(0% 0%, 36% 0%, 36% 36%, 36.1% 32.7%, 36.6% 29.5%, 37.3% 26.5%, 38.3% 23.9%, 39.5% 21.8%, 40.9% 20.2%, 42.4% 19.2%, 44.0% 18.9%, 45.6% 19.2%, 47.1% 20.2%, 48.5% 21.8%, 49.7% 23.9%, 50.7% 26.5%, 51.4% 29.5%, 51.9% 32.7%, 52.0% 36.0%, 49% 27%, 48% 18%, 47% 10%, 47% 4%, 54% 4%, 54% 30%, 50% 46%, 100% 46%, 100% 100%, 0% 100%);
  }
  /* Static overlap band along the arm's inner edge: base-arm pixels
     that stay put while the arm layer rotates, so the seam zone
     never shows background (the band is sleeve-toned sprite pixels,
     identical to the arm at rest). */
  .rig-teamsleigh .wave-band {
    clip-path: polygon(52% 36%, 46.5% 27%, 45% 18%, 44% 12%, 47% 12%, 48% 18%, 49% 27%);
    z-index: 2;
  }
  .rig-teamsleigh .wave-arm { animation: teamWave 1.1s ease-in-out infinite; }
  @keyframes teamWave {
    0%, 100% { transform: rotate(-10deg); }
    50%      { transform: rotate(16deg); }
  }
  /* Classic lounge pose: Santa's raised hand waves as he flies by. The
     arm layer clips the raised arm (sprite x 25-38%, y 0-33%, shoulder
     at ~(30%, 33%)) and swings from the shoulder; the torso clip cuts
     the arm out so the sleeve never doubles. Reduced-motion stills it
     via the .rig-part rule below. */
  /* Arc seam centered on the shoulder pivot (30%, 33%): rotation maps
     the seam onto itself, so no background gap opens (see team sleigh). */
  .rig-sleigh-wave .wave-arm {
    clip-path: polygon(18.7% 33.0%, 18.9% 28.6%, 19.5% 24.4%, 20.6% 20.5%, 22.0% 17.1%, 23.7% 14.3%, 25.7% 12.3%, 27.8% 11.0%, 30.0% 10.6%, 32.2% 11.0%, 34.3% 12.3%, 36.3% 14.3%, 38.0% 17.1%, 39.4% 20.5%, 40.5% 24.4%, 41.1% 28.6%, 41.3% 33.0%, 40% 26%, 38.5% 18%, 37.5% 10%, 37% 0%, 18.7% 0%);
    transform-origin: 30% 33%;
    z-index: 3;
    animation: sleighWave 1.1s ease-in-out infinite;
  }
  .rig-sleigh-wave .torso {
    clip-path: polygon(0% 0%, 18.3% 0%, 18.3% 33%, 18.6% 28.5%, 19.2% 24.2%, 20.3% 20.2%, 21.8% 16.7%, 23.5% 13.8%, 25.5% 11.7%, 27.7% 10.3%, 30.0% 9.9%, 32.3% 10.3%, 34.5% 11.7%, 36.5% 13.8%, 38.2% 16.7%, 39.7% 20.2%, 40.8% 24.2%, 41.4% 28.5%, 41.7% 33.0%, 40% 26%, 38.5% 18%, 37.5% 10%, 37% 0%, 100% 0%, 100% 66%, 96% 66%, 90% 65%, 82.5% 64%, 75% 66%, 68% 70%, 62% 78%, 62% 100%, 0% 100%);
  }
  .rig-sleigh-wave .wave-band {
    clip-path: polygon(41.7% 33%, 37% 24%, 35% 16%, 34.5% 10%, 36.5% 10%, 37.5% 16%, 38.5% 18%, 40% 26%);
    z-index: 2;
  }
  @keyframes sleighWave {
    0%, 100% { transform: rotate(-11deg); }
    50%      { transform: rotate(13deg); }
  }

  /* Finger countdown hand wave (John, Dec 10): at counts 5 and under
     Santa waves ONLY the hand holding the digits — his body stays
     perfectly still in the lean. The arm layer clips the raised arm
     (measured from the v4 sprites: right hand x 73-95%, left hand
     x 0-24%, both merging into the torso at y~23%) and swings it
     about the elbow along an arc seam centered on the pivot (see
     below). Reduced-motion stills it via
     the .rig-part rule below (and acts.js omits .waving when calm). */
  .finger-rig .finger-arm { z-index: 3; }
  .finger-rig .finger-arm.waving { animation: fingerWave 1s ease-in-out infinite alternate; }
  /* Elbow-pivot wave (John, Dec 10): the arm rotates about the true
     elbow (right sprite 300,232; left 172,268 of 400x672) and its
     clip boundary runs well down the forearm, past the cuff, ending
     in an arc centered on the pivot so the seam maps onto itself.
     The static band underlays the cuff and sleeve through the whole
     +-10 degree sweep; its sprite variant (SANTA_FINGER_BAND_SPRITES)
     has the wrist/thumb skin inpainted as cuff, so the band fills
     the cuff corner without ever showing a second hand. The base
     layer is a pre-erased sprite variant (SANTA_FINGER_BASE_SPRITES;
     count 5 keeps the pompom, hat tip, and brim tip). */
  @keyframes fingerWave {
    from { transform: rotate(-10deg); }
    to   { transform: rotate(10deg); }
  }
  .rig-fingers-r .finger-arm {
    clip-path: polygon(72.5% 0.0%, 100.0% 0.0%, 100.0% 34.5%, 89.5% 34.5%, 89.4% 33.8%, 89.3% 33.0%, 89.0% 32.3%, 88.6% 31.6%, 88.1% 30.9%, 87.6% 30.2%, 86.9% 29.6%, 86.1% 29.0%, 85.3% 28.4%, 84.3% 27.9%, 83.3% 27.5%, 82.2% 27.0%, 81.1% 26.7%, 80.0% 26.4%, 78.8% 26.2%, 77.5% 26.0%, 76.3% 25.9%, 75.0% 25.9%, 73.7% 25.9%, 72.5% 26.0%, 71.4% 26.2%, 72.0% 24.6%, 72.5% 20.8%, 73.2% 16.4%, 73.0% 8.9%);
    transform-origin: 75% 34.52%;
  }
  .rig-fingers-r .finger-band {
    clip-path: polygon(74.0% 13.4%, 76.0% 12.8%, 78.0% 13.1%, 80.0% 13.7%, 82.0% 14.3%, 84.0% 15.2%, 87.0% 14.9%, 90.5% 14.6%, 94.0% 15.2%, 97.0% 16.7%, 99.0% 18.8%, 100.0% 34.5%, 85.5% 34.5%, 85.5% 34.0%, 85.3% 33.4%, 85.1% 32.9%, 84.9% 32.4%, 84.5% 31.9%, 84.1% 31.4%, 83.6% 30.9%, 83.0% 30.5%, 82.4% 30.1%, 81.7% 29.7%, 81.0% 29.4%, 80.2% 29.1%, 79.4% 28.9%, 78.6% 28.7%, 77.7% 28.5%, 76.8% 28.4%, 75.9% 28.3%, 75.0% 28.3%, 74.1% 28.3%, 73.2% 28.4%, 72.4% 28.5%, 71.0% 27.1%, 70.8% 23.5%, 71.8% 19.6%, 72.8% 16.7%);
    z-index: 2;
  }
  .rig-fingers-l .finger-arm {
    clip-path: polygon(0.0% 0.0%, 28.0% 0.0%, 28.0% 7.4%, 29.0% 11.9%, 30.5% 15.6%, 32.0% 18.6%, 32.0% 21.6%, 31.5% 24.6%, 31.0% 27.1%, 32.0% 29.5%, 34.5% 31.2%, 37.5% 32.4%, 38.8% 32.1%, 37.6% 32.3%, 36.5% 32.7%, 35.5% 33.0%, 34.5% 33.4%, 33.6% 33.9%, 32.8% 34.4%, 32.0% 35.0%, 31.3% 35.5%, 30.7% 36.2%, 30.3% 36.8%, 29.9% 37.5%, 29.6% 38.2%, 29.4% 38.7%, 33.0% 37.5%, 29.5% 35.4%, 25.5% 33.0%, 21.5% 30.7%, 12.5% 28.3%, 5.0% 24.1%, 0.0% 17.9%);
    transform-origin: 43% 39.88%;
  }
  .rig-fingers-l .finger-band {
    clip-path: polygon(0.0% 20.8%, 1.2% 26.8%, 3.0% 30.1%, 10.0% 32.4%, 18.0% 34.8%, 24.5% 37.2%, 27.0% 39.0%, 33.1% 39.1%, 33.3% 38.5%, 33.5% 38.0%, 33.8% 37.6%, 34.2% 37.1%, 34.6% 36.6%, 35.1% 36.2%, 35.7% 35.8%, 36.3% 35.5%, 37.0% 35.1%, 37.7% 34.8%, 38.5% 34.6%, 39.3% 34.4%, 39.9% 34.2%, 39.5% 31.8%, 38.0% 28.3%, 37.0% 24.6%, 36.5% 19.6%, 35.0% 18.2%, 33.2% 18.8%, 31.5% 19.3%, 29.8% 19.6%, 28.0% 20.2%, 27.0% 22.0%, 26.2% 24.4%, 25.5% 26.8%, 24.5% 27.7%, 23.0% 26.8%, 21.0% 25.9%, 19.0% 25.0%, 15.5% 24.4%, 11.5% 23.5%, 7.0% 22.0%, 2.5% 20.8%);
    z-index: 2;
  }

  /* Santa walk cycle: back leg starts behind -> lifts & passes center -> lands in front -> pushes back */
  @keyframes walkBackToFront {
    0%, 100% { transform: translate(0%, 0%) rotate(4deg); }
    25%      { transform: translate(9%, -4%) rotate(-21deg); }
    50%      { transform: translate(17%, -1%) rotate(-42deg); }
    75%      { transform: translate(8%, 1%) rotate(-19deg); }
  }
  /* Front leg starts ahead -> pushes back along ground -> trails behind -> lifts & passes forward */
  @keyframes walkFrontToBack {
    0%, 100% { transform: translate(0%, -1%) rotate(-4deg); }
    25%      { transform: translate(-8%, 1%) rotate(19deg); }
    50%      { transform: translate(-17%, 0%) rotate(42deg); }
    75%      { transform: translate(-9%, -4%) rotate(21deg); }
  }

  @keyframes blowerBackToFront {
    0%, 100% { transform: translate(0%, 0%) rotate(4deg); }
    25%      { transform: translate(9%, -4%) rotate(-18deg); }
    50%      { transform: translate(18%, -1%) rotate(-36deg); }
    75%      { transform: translate(9%, 1%) rotate(-16deg); }
  }
  @keyframes blowerFrontToBack {
    0%, 100% { transform: translate(0%, -1%) rotate(-4deg); }
    25%      { transform: translate(-9%, 1%) rotate(16deg); }
    50%      { transform: translate(-18%, 0%) rotate(36deg); }
    75%      { transform: translate(-9%, -4%) rotate(18deg); }
  }

  .speech { position: fixed; pointer-events: none; z-index: 45; max-width: 190px;
            font: 700 12px/1.25 system-ui, -apple-system, sans-serif; color: #1e293b;
            background: #ffffff; border: 1.5px solid #fca5a5; border-radius: 12px;
            padding: 6px 10px; box-shadow: 0 6px 18px rgba(15,23,42,.16);
            text-align: center; white-space: normal; }
  .speech::after { content: ""; position: absolute; left: 50%; bottom: -6px;
                   width: 10px; height: 10px; background: #ffffff;
                   border-right: 1.5px solid #fca5a5; border-bottom: 1.5px solid #fca5a5;
                   transform: translateX(-50%) rotate(45deg); }
  .cane-actor { position: fixed; left: 0; will-change: transform; z-index: 3;
                padding: 6px; margin: -6px; transition: filter .15s ease; cursor: grab; touch-action: none; }
  .cane-actor:hover { filter: drop-shadow(0 0 6px rgba(214,40,40,.65)) brightness(1.06); }
  .cane-actor.dragging-cane { cursor: grabbing; z-index: 44;
                filter: drop-shadow(0 0 6px rgba(255,214,90,.9)) drop-shadow(0 10px 8px rgba(20,30,50,.35)); }
  .sign-wrap { display: flex; align-items: flex-end; gap: 0; position: relative; }
  .review-col { display: flex; flex-direction: column; align-items: flex-end; gap: 6px; }
  .review-btns { display: flex; gap: 6px; pointer-events: auto; position: relative; z-index: 1; transform: translateX(-28px); }
  .review-btn { all: initial; font: 600 13px/1 system-ui, -apple-system, sans-serif; padding: 8px 13px;
                border-radius: 14px; background: #fff; color: #334155; cursor: pointer;
                box-shadow: 0 2px 6px rgba(15,23,42,.25); }
  .review-btn.yes { background: #c1121f; color: #fff; }
  .review-btn:hover { filter: brightness(1.08); }
  .review-btn:focus-visible { outline: 2px solid #0284c7; outline-offset: 2px; }
  .sign-board { filter: drop-shadow(0 6px 12px rgba(15,23,42,.22)); }
  canvas.snow { position: fixed; left: 0; top: 0; pointer-events: none; z-index: 1;
                transition: opacity .3s ease, filter .3s ease; }
  canvas.snow.back { opacity: .16; filter: blur(1.5px); }
  /* Constant-snow control: a small icy-blue snowflake along the right
     side (the old right-edge slider bar fought the page scrollbar).
     It drags up or down to where the user likes it and remembers the
     spot; dropped on the Advent tree it hangs there as a twinkling
     ornament. Hover gives the flake a soft icy glow and turns it
     translucent; clicking drops a slider panel down (up, near the
     bottom); moving away collapses it back to the flake. Only the
     flake and the open panel take clicks. When a focused textbox sits
     under it, the control ghosts like the other decorations so typing
     is never covered. Position (left/top) is set by SnowControl.
     z-index 42 is the ornament layer (.advent-orn): above the tree
     (30) and presents (31), so a flake dragged onto the tree hangs
     IN FRONT of the foliage like the other ornaments. */
  .snowctl { position: fixed; left: 0; top: 0; width: 46px; z-index: 42; pointer-events: none;
             display: flex; flex-direction: column; align-items: flex-end;
             transition: opacity .25s ease, filter .25s ease; }
  .snowctl.up { flex-direction: column-reverse; }
  .snowctl-icon { pointer-events: auto; width: 34px; height: 34px; padding: 4px; border: 0;
                  border-radius: 50%; cursor: grab; touch-action: none; display: flex; align-items: center; justify-content: center;
                  background: radial-gradient(circle, rgba(224,242,254,.55) 0%, rgba(224,242,254,0) 72%);
                  transition: background .2s ease, filter .2s ease; }
  .snowctl.dragging .snowctl-icon { cursor: grabbing; }
  .snowctl.near .snowctl-icon { filter: drop-shadow(0 0 10px rgba(56,189,248,.95)); }
  .snowctl.near .snowctl-icon svg { opacity: .85; transform: scale(1.18) rotate(15deg); }
  /* Ornament state (John, Dec 10): on the tree the flake is SOLID
     and highly visible — fully opaque deeper icy blue with a white
     core and a static glow, on a solid icy disc so it pops against
     snow-white branches. No blinking/pulsing, no translucency. */
  .snowctl.orn .snowctl-icon {
    background: radial-gradient(circle, rgba(224,242,254,.97) 0%, rgba(186,230,253,.88) 55%, rgba(186,230,253,.4) 78%, rgba(186,230,253,0) 100%);
    filter: drop-shadow(0 0 6px rgba(2,132,199,.55)); }
  .snowctl.orn .snowctl-icon svg { opacity: 1; width: 26px; height: 26px;
    filter: drop-shadow(0 0 5px rgba(2,132,199,.6)) drop-shadow(0 1px 2px rgba(2,132,199,.55)); }
  .snowctl.orn .snowctl-icon svg g { stroke: #0284c7; stroke-width: 2.1; }
  .snowctl.orn .snowctl-icon svg circle { fill: #ffffff; stroke: #0369a1; }
  .snowctl.orn:hover .snowctl-icon svg, .snowctl.orn.open .snowctl-icon svg { opacity: 1; }
  /* Pulse states (John, Dec 10 — corrected): ON the tree the flake
     is solid and STEADY — no pulse cycle ever; hover only brightens
     the glow statically so it reads as the control. OFF the tree
     (right-edge resting state) it breathes slowly so users notice
     it. Pointer cursor on the ornament. */
  .snowctl.orn .snowctl-icon { cursor: pointer; }
  .snowctl.orn:hover .snowctl-icon { filter: drop-shadow(0 0 13px rgba(56,189,248,.95)); }
  .snowctl:not(.orn):not(.open):not(.dragging):not(.ghost):not(.intro):not(:hover) .snowctl-icon {
    animation: snowctlBreathe 2.8s ease-in-out infinite; }
  @keyframes snowctlBreathe {
    0%, 100% { filter: drop-shadow(0 0 2px rgba(56,189,248,.35)); }
    50% { filter: drop-shadow(0 0 9px rgba(56,189,248,.8)); }
  }
  .snowctl-icon svg { width: 24px; height: 24px; opacity: .95;
                      filter: drop-shadow(0 1px 2px rgba(2,132,199,.4));
                      transition: opacity .2s ease, filter .2s ease, transform .2s ease; }
  .snowctl:hover .snowctl-icon, .snowctl-icon:focus-visible, .snowctl.open .snowctl-icon {
    background: radial-gradient(circle, rgba(224,242,254,.9) 0%, rgba(186,230,253,.5) 55%, rgba(186,230,253,0) 80%);
    filter: drop-shadow(0 0 8px rgba(56,189,248,.85)); }
  .snowctl:hover .snowctl-icon svg, .snowctl.open .snowctl-icon svg { opacity: .78; transform: scale(1.08) rotate(15deg); }
  .snowctl-icon:focus-visible { outline: 2px solid #0284c7; outline-offset: 2px; }
  .snowctl-panel { pointer-events: auto; margin-top: 6px; width: 46px; padding: 12px 0;
                   border-radius: 14px; background: rgba(240,249,255,.94);
                   border: 1px solid rgba(125,211,252,.85);
                   box-shadow: 0 8px 22px rgba(2,132,199,.28);
                   display: none; justify-content: center; }
  .snowctl.up .snowctl-panel { margin: 0 0 6px; }
  .snowctl.open .snowctl-panel { display: flex; animation: snowctlIn .18s ease-out; }
  @keyframes snowctlIn { from { opacity: 0; transform: translateY(-4px); } to { opacity: 1; transform: none; } }
  .snowctl-track { position: relative; width: 22px; height: 120px; cursor: ns-resize;
                   touch-action: none; outline: none; }
  .snowctl-track::before { content: ""; position: absolute; left: 50%; top: 0; transform: translateX(-50%);
                           width: 6px; height: 100%; border-radius: 3px;
                           background: rgba(125,211,252,.45);
                           box-shadow: inset 0 0 0 1px rgba(2,132,199,.25); }
  .snowctl-fill { position: absolute; left: 50%; bottom: 0; transform: translateX(-50%);
                  width: 6px; border-radius: 3px; background: rgba(56,189,248,.85); }
  .snowctl-thumb { position: absolute; left: 50%; width: 20px; height: 20px; border-radius: 50%;
                   transform: translate(-50%, 50%); background: #e0f2fe; border: 2px solid #38bdf8;
                   box-shadow: 0 1px 5px rgba(2,132,199,.5); }
  .snowctl-track:focus-visible .snowctl-thumb { box-shadow: 0 0 0 3px rgba(2,132,199,.45), 0 1px 5px rgba(2,132,199,.5); }
  .snowctl.ghost { opacity: .16; filter: blur(1px) saturate(.6); }
  .snowctl.ghost .snowctl-icon, .snowctl.ghost .snowctl-panel { pointer-events: none; }
  .snowctl.intro .snowctl-icon { animation: snowctlIntro 2.4s ease-out 1; }
  @keyframes snowctlIntro {
    0%, 55% { filter: brightness(1.5) drop-shadow(0 0 8px rgba(56,189,248,.9)); }
    100% { filter: none; }
  }
  .ledgehit { position: fixed; pointer-events: auto; cursor: pointer; z-index: 1; }
  /* Elves sit just above the card snow and always below Santa (.actor z 2). */
  .elfbox { position: fixed; overflow: hidden; pointer-events: none; z-index: 1; }
  .elfbox .elf { position: absolute; left: 0; top: 0; will-change: transform; }
  /* Rigged elf: arms + broom swing side to side from the shoulders, two legs stride front to back. */
  .elfbox .elf-face { position: relative; width: 100%; }
  .elf-broom { position: fixed; pointer-events: none; z-index: 1; transform-origin: 50% 100%; }
  .elfbox .elf.trick img { animation: none !important; }
  /* During a trick the broom arm is hidden, the stub sleeve clipped off, and free arms drawn. */
  .elfbox .elf.trick img.body { clip-path: polygon(0 0, 100% 0, 100% 49%, 34% 49%, 34% 100%, 0 100%); }
  .elfbox .elf-face .elf-arm { position: absolute; top: 45.5%; width: 30%; height: 9%; transform-origin: 6% 50%; transform: rotate(80deg); }
  .elfbox .elf-face .elf-arm svg { display: block; }
  .elfbox .elf-face img { position: absolute; left: 0; top: 0; width: 100%; height: auto; }
  .elfbox .elf-face img.body { position: relative; display: block; }
  .elfbox .elf-face img.arms { transform-origin: 24% 50%; animation: elfBroom var(--beat, .56s) ease-in-out infinite; }
  .elfbox .elf-face { animation: elfBob calc(var(--beat, .56s) / 2) ease-in-out infinite; }
  .elfbox .elf.trick .elf-face { animation: none; }
  .elfbox .elf-face img.leg { left: -8%; transform-origin: 37% 75%; animation: elfStride var(--beat, .56s) linear infinite; }
  .elfbox .elf-face img.leg.far { left: -17%; filter: brightness(.78); animation-delay: calc(var(--beat, .56s) / -2); }
  @keyframes elfBroom {
    0%, 100% { transform: translate(-7%, 1%) rotate(-6deg); }
    50%      { transform: translate(7%, -1%) rotate(6deg); }
  }
  /* One leg's gait (sprite faces right; positive rotation swings the foot
     backward): planted at full front reach, sweeping back at ground speed
     to full backswing/toe-off (0-50%), then lifting and swinging forward
     through the air to land in front again (50-100%). The far leg runs half
     a cycle behind. --beat is matched to the elf's ground speed
     (Ledges.beatFor) so the planted foot travels with the ground instead of
     sliding under the body. */
  @keyframes elfStride {
    0%   { transform: rotate(-24deg) translateY(0); }
    50%  { transform: rotate(24deg) translateY(0); }
    62%  { transform: rotate(14deg) translateY(-5%); }
    82%  { transform: rotate(-12deg) translateY(-6%); }
    100% { transform: rotate(-24deg) translateY(0); }
  }
  @keyframes elfBob {
    0%, 100% { translate: 0 0; }
    50%      { translate: 0 -2.2%; }
  }
  /* Free arms swing opposite the same-side leg: leg planted forward (0%) -> arm back;
     leg at full backswing (50%) -> arm forward. Angles hang around 85deg (straight down). */
  @keyframes elfArmSwing {
    0%   { transform: rotate(105deg); }
    50%  { transform: rotate(65deg); }
    100% { transform: rotate(105deg); }
  }
  /* Arms holding a box overhead can't swing; a small bob keeps them alive without losing the grip. */
  @keyframes elfArmBobNear {
    0%, 100% { transform: rotate(-67deg); }
    50%      { transform: rotate(-73deg); }
  }
  @keyframes elfArmBobFar {
    0%, 100% { transform: rotate(-107deg); }
    50%      { transform: rotate(-113deg); }
  }
  .elfbox.arm-swing .elf-arm.near { animation: elfArmSwing var(--beat, .5s) linear infinite; }
  .elfbox.arm-swing .elf-arm.far { animation: elfArmSwing var(--beat, .5s) linear infinite; animation-delay: calc(var(--beat, .5s) / -2); }
  .elfbox.advent-carrier.carrying .elf-arm.near { animation: elfArmBobNear var(--beat, .5s) ease-in-out infinite; }
  .elfbox.advent-carrier.carrying .elf-arm.far { animation: elfArmBobFar var(--beat, .5s) ease-in-out infinite; animation-delay: calc(var(--beat, .5s) / -2); }
  .elfbox.still .elf-arm { animation: none !important; }
  .pilehit { position: fixed; bottom: 0; pointer-events: auto; cursor: pointer; z-index: 1; }
  .decor { position: fixed; inset: 0; pointer-events: none; z-index: 0; }
  svg.garland { position: fixed; inset: 0; pointer-events: none; transition: opacity .35s, filter .35s;
                filter: drop-shadow(0 2px 2px rgba(0,0,0,.25)); }
  svg.snowbase { position: fixed; left: 0; bottom: 0; width: 100%; height: 16px; pointer-events: none;
                 filter: drop-shadow(0 -1px 2px rgba(90,120,160,.18)); }
  .glint { animation: gtw 3.2s ease-in-out infinite; }
  .glint.k1 { animation-delay: -.8s; } .glint.k2 { animation-delay: -1.6s; } .glint.k3 { animation-delay: -2.4s; }
  svg.garland.back { opacity: .16; filter: blur(1.5px); }
  .gbulb { animation: gtw 2.4s ease-in-out infinite; }
  .gbulb.k1 { animation-delay: -.6s; } .gbulb.k2 { animation-delay: -1.2s; } .gbulb.k3 { animation-delay: -1.8s; }
  @keyframes gtw { 0%, 100% { opacity: 1; } 50% { opacity: .45; } }
  .tree-wrap { position: fixed; bottom: -6px; height: min(230px, 30vh); opacity: .97;
               filter: drop-shadow(0 2px 4px rgba(30,50,70,.18));
               transition: opacity .3s ease, filter .3s ease, transform .3s ease; }
  .tree-wrap.l { left: 0; transform: translateX(-50%); transform-origin: 0 100%; }
  .tree-wrap.r { right: 0; transform: translateX(50%); transform-origin: 100% 100%; }
  /* Mouse over a tree: it steps back into the background so the page shows through. */
  .tree-wrap.back { opacity: .16; filter: blur(1.5px) saturate(.6); }
  .tree-wrap.l.back { transform: translateX(-50%) scale(.9); }
  .tree-wrap.r.back { transform: translateX(50%) scale(.9); }
  .tree-img { height: 100%; width: auto; display: block; }
  /* Advent: its own tree at the right edge, in front of everything else on the stage (decor,
     snow, Santa, elves). It never catches a click; only the presents, the opened ornament and the
     placed ornaments do. Size and position are set from advent.js (1/2 of the window tall,
     almost wholly on screen, standing in its snow bank). */
  .advent-tree { position: fixed; bottom: -6px; z-index: 30; pointer-events: none; opacity: 1;
                 filter: drop-shadow(0 2px 4px rgba(30,50,70,.18)); transition: opacity .3s ease, filter .3s ease; }
  .advent-tree .tree-img { width: 100%; height: 100%; }
  .advent-bank { position: absolute; left: 50%; bottom: 0; transform: translateX(-50%);
                 width: 152%; height: 13%; pointer-events: none; }
  .advent-bank svg { width: 100%; height: 100%; display: block; overflow: visible; }
  .advent-tree.faded { opacity: .16; filter: blur(1.5px) saturate(.6); }
  svg.advent-lights, svg.advent-orns { position: absolute; inset: 0; width: 100%; height: 100%; overflow: visible; pointer-events: none; }
  svg.advent-orns { filter: drop-shadow(0 1px 1.5px rgba(20,30,40,.35)); touch-action: none; }
  svg.advent-orns .adv-o { pointer-events: visiblePainted; cursor: grab; }
  svg.advent-orns .adv-cane { pointer-events: visiblePainted; cursor: grab; }
  svg.advent-orns .adv-cane:hover { filter: drop-shadow(0 0 4px rgba(255,214,90,.95)); }
  svg.advent-orns .adv-star { pointer-events: none; }
  svg.advent-lights { filter: drop-shadow(0 0 1.5px rgba(255,236,170,.7)); }
  .adv-bulb { opacity: 1; }
  @keyframes advLightOn { 0% { opacity: 0; } 60% { opacity: 1; filter: brightness(1.6); } 100% { opacity: 1; } }
  @keyframes advTwinkle { 0%, 100% { opacity: 1; } 50% { opacity: .55; } }
  .adv-star .adv-glow { transform-box: fill-box; transform-origin: center; animation: advGlow 3.2s ease-in-out infinite; }
  .adv-star .adv-glint { transform-box: fill-box; transform-origin: center; animation: advGlint 2.4s ease-in-out infinite; }
  .adv-star .adv-glint.g2 { animation-delay: -.8s; } .adv-star .adv-glint.g3 { animation-delay: -1.6s; } .adv-star .adv-glint.g4 { animation-delay: -1.2s; animation-duration: 3.1s; }
  .adv-star .adv-rays { transform-box: fill-box; transform-origin: center; animation: advRays 4.6s ease-in-out infinite; }
  @keyframes advRays { 0%, 100% { opacity: .5; transform: rotate(0deg) scale(.96); } 50% { opacity: .85; transform: rotate(6deg) scale(1.04); } }
  @keyframes advGlow { 0%, 100% { opacity: .8; transform: scale(.94); } 50% { opacity: 1; transform: scale(1.08); } }
  @keyframes advGlint { 0%, 100% { opacity: .15; transform: scale(.5); } 50% { opacity: 1; transform: scale(1.15); } }
  .advent-today { position: fixed; inset: 0; z-index: 41; pointer-events: none; }
  .advent-pile { position: fixed; inset: 0; z-index: 31; pointer-events: none; }
  .advent-present { position: fixed; z-index: 31; pointer-events: none; transition: opacity .3s ease, filter .3s ease; }
  .advent-present.faded:not(.opened) { opacity: .16; filter: blur(1.5px) saturate(.6); }
  .advent-present.opened svg.advent-box .body, .advent-present.opened svg.advent-box .lid { pointer-events: none; }
  .advent-present svg.advent-box { pointer-events: none; outline: none;
                                   filter: drop-shadow(0 3px 5px rgba(20,30,50,.22)); }
  .advent-present svg.advent-box .body, .advent-present svg.advent-box .lid { pointer-events: visiblePainted; cursor: pointer; }
  .advent-present svg.advent-box:hover { filter: drop-shadow(0 0 7px rgba(255,214,90,.85)) drop-shadow(0 3px 5px rgba(20,30,50,.22)); }
  .advent-present svg.advent-box:focus-visible { outline: 2px solid #0284c7; outline-offset: 2px; }
  .advent-orn { position: fixed; left: 0; top: 0; z-index: 42; pointer-events: auto; cursor: grab; touch-action: none;
                filter: drop-shadow(0 3px 5px rgba(20,30,50,.3)); }
  .advent-orn.flying { pointer-events: none; filter: drop-shadow(0 0 6px rgba(255,214,90,.95)) drop-shadow(0 4px 5px rgba(20,30,50,.3)); }
  .advent-orn:active, .advent-orn.dragging { cursor: grabbing; }
  /* In the hand: a soft drop shadow below and a warm glow around it. */
  .advent-orn.dragging { filter: drop-shadow(0 0 6px rgba(255,214,90,.9)) drop-shadow(0 10px 8px rgba(20,30,50,.35)); }
  .elfbox.advent-carrier { overflow: visible; z-index: 39; }
  .elfbox.advent-carrier .elf.trick .elf-face { animation: elfBob calc(var(--beat, .5s) / 2) ease-in-out infinite; }
  .elfbox.advent-carrier .elf.trick img.leg { animation: elfStride var(--beat, .5s) linear infinite !important; }
  /* The shorthand above resets animation-delay to 0, which would put both
     carrier legs in phase (sweeping together). Restore the far leg's
     half-cycle offset so the legs stride independently. */
  .elfbox.advent-carrier .elf.trick img.leg.far { animation-delay: calc(var(--beat, .5s) / -2) !important; }
  .elfbox.advent-carrier.still .elf.trick .elf-face { animation: none; }
  .elfbox.advent-carrier.still .elf.trick img.leg { animation: none !important; }
  .advent-orn.waiting .advent-bob { animation: advBob 1.8s ease-in-out infinite; transform-origin: 0 0; }
  .advent-orn.waiting:hover { filter: drop-shadow(0 0 8px rgba(255,214,90,.95)) drop-shadow(0 3px 5px rgba(20,30,50,.3)); }
  @keyframes advBob { 0%, 100% { transform: rotate(-6deg); } 50% { transform: rotate(6deg); } }
  .advent-card { position: fixed; z-index: 46; pointer-events: auto; cursor: pointer; box-sizing: border-box;
                 font-family: system-ui, -apple-system, "Segoe UI", sans-serif; color: #1e293b; text-align: left;
                 background: linear-gradient(#fffdf8, #fef6e4); border: 2px solid #e5c76b;
                 box-shadow: 0 8px 22px rgba(15,23,42,.2), inset 0 0 0 3px #fff; }
  .advent-card .ac-day { font-weight: 800; color: #17703f; letter-spacing: .02em; margin-bottom: 4px; }
  .advent-card .ac-setup { font-weight: 700; line-height: 1.3; }
  .advent-card .ac-punch { font-weight: 800; color: #b91c1c; line-height: 1.3; margin-top: 6px;
                           opacity: 0; transform: translateY(4px); transition: opacity .4s ease, transform .4s ease; }
  .advent-card .ac-punch.shown { opacity: 1; transform: none; }
  .advent-card .ac-hint { color: #64748b; font-weight: 600; margin-top: 7px; line-height: 1.25; }
  /* The magic sign beside the pile (6+ unopened presents): only its button catches a click. */
  .advent-sign { position: fixed; z-index: 44; pointer-events: none; }
  .advent-sign.moving { pointer-events: auto; cursor: pointer; }
  .advent-sign.moving > *, .advent-sign.moving .as-btn, .advent-sign.moving .as-no { pointer-events: none; }
  .advent-sign svg { position: absolute; left: 0; top: 0; width: 100%; height: 100%; overflow: visible;
                     filter: drop-shadow(0 3px 4px rgba(30,20,10,.3)); }
  .advent-sign .as-text { position: absolute; left: 7%; right: 7%; text-align: center; line-height: 1.12;
                          font-family: Georgia, "Times New Roman", serif; font-weight: 700; color: #fff6dc;
                          text-shadow: 0 1px 0 #3d2410, 0 0 3px rgba(40,20,5,.6); }
  .advent-sign .as-btn { position: absolute; left: 50%; transform: translateX(-50%); pointer-events: auto; cursor: pointer;
                         font-family: system-ui, -apple-system, "Segoe UI", sans-serif; font-weight: 800; color: #5c3806;
                         border: 2px solid #8a5a0c; border-radius: 999px; padding: 0; white-space: nowrap;
                         background: linear-gradient(#fff4b8, #f2c94c 55%, #d9a21e); box-shadow: 0 2px 0 #6b4006, 0 0 8px rgba(255,214,90,.7); }
  .advent-sign .as-btn:hover { filter: brightness(1.08); box-shadow: 0 2px 0 #6b4006, 0 0 14px rgba(255,214,90,1); }
  .advent-sign .as-btn:active { transform: translateX(-50%) translateY(2px); box-shadow: 0 0 0 #6b4006; }
  .advent-sign .as-btn:focus-visible { outline: 2px solid #0284c7; outline-offset: 2px; }
  .advent-sign .as-btn:disabled { cursor: default; filter: saturate(.6); }
  .advent-sign .as-no { position: absolute; left: 50%; transform: translateX(-50%); pointer-events: auto; cursor: pointer;
                         font-family: system-ui, -apple-system, "Segoe UI", sans-serif; font-weight: 700; color: #fff6dc;
                         background: rgba(74,42,16,.55); border: 1.5px solid rgba(255,246,220,.65); border-radius: 999px; padding: 0; white-space: nowrap; }
  .advent-sign .as-no:hover { background: rgba(74,42,16,.8); }
  .advent-sign .as-no:focus-visible { outline: 2px solid #0284c7; outline-offset: 2px; }
  .advent-sign .as-no:disabled { cursor: default; }
  /* Hovering the sign steps its board back (like the tree) so the pile and page show through;
     the buttons stay solid so Open All / No thanks remain easy to hit. */
  .advent-sign svg, .advent-sign .as-text { transition: opacity .25s ease; }
  .advent-sign.faded svg, .advent-sign.faded .as-text { opacity: .16; }
  .tree-far { position: fixed; bottom: 24px; height: min(140px, 18vh); opacity: .5;
              filter: blur(.5px) saturate(.6) brightness(1.1); pointer-events: none;
              transition: opacity .3s ease, filter .3s ease; }
  .tree-far.back { opacity: .08; filter: blur(1.5px) saturate(.6); }
  .tree-far.l { left: clamp(8px, 2.2vw, 34px); }
  .tree-far.r { right: clamp(8px, 2.2vw, 34px); }
  .drift { position: fixed; bottom: -8px; width: clamp(150px, 14vw, 200px); height: 50px; pointer-events: none;
           border-radius: 50% 50% 0 0 / 100% 100% 0 0;
           background: radial-gradient(ellipse at 50% 0%, #ffffff 0%, #f1f6fc 45%, #dde8f5 100%);
           box-shadow: 0 -1px 6px rgba(255,255,255,.35); opacity: .9; }
  .drift { transition: opacity .3s ease; }
  .drift.back { opacity: .12; }
  .drift.l { left: -40px; }
  .drift.r { right: -40px; }
  .tree-ornaments { position: absolute; inset: 0; width: 100%; height: 100%; pointer-events: none; }
  .orn { animation: ornGlow 2.8s ease-in-out infinite; }
  .orn.d1 { animation-delay: -.7s; } .orn.d2 { animation-delay: -1.4s; } .orn.d3 { animation-delay: -2.1s; }
  @keyframes ornGlow { 0%, 100% { opacity: 1; } 50% { opacity: .45; } }
  svg.lights { position: fixed; left: 0; top: 0; overflow: visible; }
  .bulb { transform-box: fill-box; transform-origin: center; }
  .blink .bulb { animation: twinkle 2.4s ease-in-out infinite; }
  .blink .k1 { animation-delay: -.6s; } .blink .k2 { animation-delay: -1.2s; } .blink .k3 { animation-delay: -1.8s; }
  .chase .bulb { animation: chase 1.8s ease-in-out infinite; }
  @keyframes twinkle { 0%, 100% { opacity: 1; } 50% { opacity: .35; } }
  @keyframes chase {
    0%, 100% { opacity: .32; transform: scale(.92); }
    22%      { opacity: 1; transform: scale(1.12); }
    48%      { opacity: .45; transform: scale(.96); }
  }
  @media (prefers-reduced-motion: reduce) {
    .blink .bulb, .chase .bulb, .orn, .rig-part, .advent-bob, .adv-bulb, .adv-glow, .adv-glint, .adv-rays, .snowctl.intro .snowctl-icon, .snowctl.open .snowctl-panel, .snowctl .snowctl-icon, .rudolph-glow { animation: none !important; }
    .adv-glint { opacity: .8; }
  }
`;

function ensureStage() {
  if (host && host.isConnected) return layer;
  host = document.createElement("santa-pop-in");
  host.style.cssText =
    "position:fixed;inset:0;z-index:2147483647;pointer-events:none;display:block;";
  root = host.attachShadow({ mode: "open" });
  const style = document.createElement("style");
  style.textContent = CSS;
  layer = document.createElement("div");
  layer.className = "layer";
  root.append(style, layer);
  (document.body || document.documentElement).appendChild(host);
  return layer;
}

function el(tag, props = {}, parent) {
  const n = document.createElement(tag);
  Object.assign(n, props);
  if (props.style) n.style.cssText = props.style;
  (parent || ensureStage()).appendChild(n);
  return n;
}

// Resolve when an animation finishes or the act is aborted.
function played(anim, signal) {
  return new Promise((resolve) => {
    const done = () => {
      signal?.removeEventListener("abort", abort);
      anim.onfinish = anim.oncancel = null;
      resolve();
    };
    const abort = () => { anim.cancel(); done(); };
    anim.onfinish = anim.oncancel = done;
    if (signal?.aborted) abort();
    else signal?.addEventListener("abort", abort, { once: true });
  });
}

// A soft contact shadow so walkers feel planted on the ground.
const addShadow = (actor) => el("div", { className: "shadow" }, actor);

// Moves an actor straight across the window, entering and leaving just off
// screen (pad px), optionally running overrun px further out on the far side.
// Facing follows the direction of travel. speed is in px per second.
function crossScreen(actor, ltr, width, { speed, pad = 10, overrun = 0 }) {
  const W = window.innerWidth;
  const flip = ltr ? "" : " scaleX(-1)";
  const from = ltr ? -width - pad : W + pad;
  const to = ltr ? W + pad + overrun : -width - pad - overrun;
  const duration = (Math.abs(to - from) / speed) * 1000;
  const trip = actor.animate(
    [{ transform: `translateX(${from}px)${flip}` }, { transform: `translateX(${to}px)${flip}` }],
    { duration, easing: "linear", fill: "forwards" }
  );
  return { trip, duration };
}
