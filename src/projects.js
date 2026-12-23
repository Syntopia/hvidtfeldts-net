// The works; the first twelve have a sphere each, the rest borrow one (`sphere`). Edit titles, texts, chapter names and links here; `world` names the module that draws it.
export const PROJECTS = [
  { id: 'structure-synth', group: 'Projects', year: 2007, title: 'Structure Synth', world: 'structure', links: [['site', 'SourceForge', 'Structure Synth', 'http://structuresynth.sourceforge.net']],
    intro: 'I created Structure Synth in 2007 as a spare-time project inspired by Context Free. It introduced EisenScript, a design grammar for generating complex three-dimensional structures from simple recursive rules. Released as open-source software, Structure Synth has since been downloaded more than 100,000 times and has been used by artists and designers around the world. It was featured in WIRED by science fiction author Bruce Sterling, and artwork created with Structure Synth has appeared on the cover of Communications of the ACM and in the influential computer graphics textbook Physically Based Rendering: From Theory to Implementation.',
    chapters: [
      ['Viola Nouveau', '', '3571168238'],
      ['Nine Worthies', '', '3335648185'],
      ['Moduli Creatures', '', '4477719118'],
      ['Pure Structure', '', '3622560307'],
      ['Derived Octopus', '', '3910636568'],
      ['Modulo Shrimp', '', '4445800633']], hint: 'Drag to turn. Click to grow again from a new seed.' },
  { id: 'fragmentarium', group: 'Projects', year: 2011, title: 'Fragmentarium', world: 'mandelbox', links: [['github', 'GitHub', 'Fragmentarium', 'https://github.com/Syntopia/Fragmentarium'], ['app', 'Web app', 'FragmentariumWeb', 'https://syntopia.github.io/FragmentariumWeb/']],
    // an introduction may hold [links](https://…) and several paragraphs
    intro: `I started developing [Fragmentarium](https://syntopia.github.io/Fragmentarium/) in 2010 and released it as open-source software in 2011. Inspired by Adobe’s Pixel Bender, it was one of the first GPU-accelerated integrated development environments (IDEs) specifically designed for exploring three-dimensional fractals and generative art in real time.

Much of the inspiration and many of the mathematical formulas came from the remarkably creative community at [Fractal Forums](https://fractalforums.org/), with special thanks to Knighty and Kali for their contributions.

Fragmentarium has since been used by digital artists around the world, with the Windows version alone exceeding [20,000 downloads](https://somsubhra.github.io/github-release-stats/?username=Syntopia&repository=Fragmentarium&page=1&per_page=5). It has been used to create experimental films such as Richard Rosenman’s [Menger](https://hatchstudios.com/work/menger/) and music videos featured in [VICE](https://www.vice.com/en/article/alien-liquids-shapeshift-nightmarish-music-video/).`,
    chapters: [['', '']], hint: 'Drag to turn. Scroll to move closer.' },
  { id: 'mandelbulb', group: 'Explorations', year: 2009, title: 'Mandelbulb', world: 'bulb',
    links: [['blog', 'Blog post', 'The Holy Grail', 'https://blog.hvidtfeldts.net/index.php/2011/09/distance-estimated-3d-fractals-iv-the-holy-grail/']],
    intro: `The Mandelbulb is how I became interested in 3D fractals. It appeared in 2009 on [Fractal Forums](https://fractalforums.org/), the community where all of this originated, after a long search for a true three-dimensional Mandelbrot set. The version drawn here is the power-8 formula, suggested by Paul Nylander and building on the work of Daniel White.

The trouble is that there is no natural way to multiply numbers with three components. I made up some multiplication rules anyway, just to see what they would look like. A few of those experiments are shown here, and I [wrote about them on my blog](https://blog.hvidtfeldts.net/index.php/2011/09/distance-estimated-3d-fractals-iv-the-holy-grail/) in 2011.`,
    chapters: [['Mandelbulb', ''], ['Drifting power', ''], ['Hypercomplex I', ''], ['Hypercomplex II', ''], ['Hypercomplex III', ''], ['Turned quaternion', '']], hint: 'Drag to turn. Scroll to move closer.' },
  { id: 'quaternion-julia', group: 'Explorations', year: 2012, title: 'Quaternion Julia', world: 'julia', pale: true, links: [['blog', 'Blog post', 'Stereographic quaternion Julias', 'https://blog.hvidtfeldts.net/index.php/2012/10/stereographic-quaternion-julias/']],
    intro: `There is a direct generalization from the two-dimensional Mandelbrot and Julia sets to four dimensions: replace the complex numbers with quaternions, and keep the formula exactly as it is. Unfortunately, the result is lacking in detail. Slice through it, and you mostly find smooth, rounded shapes.

However, you can spice it up a bit. Instead of a plain slice, I tried a [stereographic projection](https://blog.hvidtfeldts.net/index.php/2012/10/stereographic-quaternion-julias/), which wraps all of 3D space onto a sphere in 4D. The last two follow a suggestion by Daniel Piker: split the four coordinates into a starting point and a seed for the ordinary, complex Julia set.`,
    chapters: [['Plain slice', ''], ['Stereographic, drifting', ''], ['Stereographic', ''], ['Complex split I', ''], ['Complex split II', '']], hint: 'Drag to turn. Scroll to move closer.' },
  { id: 'platonic-solids', group: 'Explorations', year: 2010, title: 'Platonic Solids', world: 'platonic', links: [['blog', 'Blog', 'June 2010', 'https://blog.hvidtfeldts.net/index.php/2010/06/01/']],
    intro: `I have always been fascinated by the five "perfect" Platonic solids. Every face is the same regular polygon, every corner is alike, and there are only five of them.

So I was thrilled when I saw that it is possible to create perfect recursive, fractal versions of these: each solid is built from smaller copies of itself, which are built from smaller copies again. The method is Knighty's, from Fractal Forums.`,
    chapters: [['Tetrahedron', ''], ['Cube', ''], ['Octahedron', ''], ['Dodecahedron', ''], ['Icosahedron', '']], hint: 'Drag to turn. Scroll to move closer.' },
  { id: 'polytopes', group: 'Projects', year: 2018, title: '4D Polytopes', world: 'polytopes', links: [['app', 'Web app', 'Polytopia', 'https://syntopia.github.io/Polytopia/polytopes.html']],
    intro: `Years ago I stumbled upon the 4D polytopes: the four-dimensional relatives of the cube and the other Platonic solids. They intrigued me, but the mathematics behind them made absolutely no sense to me.

In 2018 I decided to figure out how they work. It took mirrors, symmetry groups and a good deal of folding space. [Polytopia](https://syntopia.github.io/Polytopia/polytopes.html) is my attempt to explain it, step by step.`,
    chapters: [['Tesseract', 'Eight cubes, three around every edge. A 4D rotation turns it inside out.'], ['24-cell', 'Twenty-four octahedra. It has no counterpart in three dimensions.'], ['120-cell', 'A hundred and twenty dodecahedra, six hundred corners, one edge drawn.']], hint: 'Drag to turn. Scroll to move closer.' },
  { id: 'knots', group: 'Explorations', year: 2012, title: 'Knots', world: 'knots', links: [['blog', 'Blog post', 'Knots and polyhedra', 'https://blog.hvidtfeldts.net/index.php/2012/01/knots-and-polyhedra/']],
    intro: `I am not sure exactly why I like knots so much. But I find it fascinating that you can come up with a distance estimation formula for them: for every point in space, it gives an estimate of how far you are from the surface of the knot.

The formulas here build on work by DarkBeam and Knighty on Fractal Forums.`,
    chapters: [['Trefoil', ''], ['Linked', ''], ['Cable', '']], hint: 'Drag to turn. Scroll to move closer.' },
  { id: 'reaction-diffusion', group: 'Explorations', year: 2012, title: 'Reaction and Diffusion', world: 'reaction',
    intro: `This dates back to 1952, when Alan Turing published [The Chemical Basis of Morphogenesis](https://doi.org/10.1098/rstb.1952.0012). He showed that two substances which react with each other, and spread at different speeds, can form patterns all by themselves.

The same idea has been used to explain how the zebra gets its stripes and the leopard its spots: no plan for the finished pattern is needed, only a simple chemical rule at work everywhere in the skin.`,
    chapters: [['Coral', ''], ['Division', ''], ['Labyrinth', '']], hint: 'Draw with the pointer to feed the reaction.' },
  { id: 'physarum', group: 'Extras', title: 'Physarum', world: 'physarum',
    intro: 'Many thousands of simple agents, modelled on slime mould. Each follows the trail that the others leave.',
    chapters: [['Network', 'Short sight and steady steps draw a web.'], ['Veins', 'Looking further ahead draws longer, wider paths.'], ['Cells', 'Sharper turns close the web into rooms.']], hint: 'Move the pointer to attract the agents.' },
  { id: 'pseudo-kleinian', group: 'Explorations', year: 2012, title: 'Pseudo-Kleinian', world: 'kleinian', links: [['blog', 'Blog post', 'Epilogue', 'https://blog.hvidtfeldts.net/index.php/2012/05/distance-estimated-3d-fractals-part-viii-epilogue/']],
    intro: `Pseudo-Kleinian systems are close relatives of the Mandelbox. Fold space into a box, turn it inside out in a sphere, shift it a little, and repeat, but leave out the scaling. After a few rounds, put in something very simple, such as a plane or a Menger sponge, and the folds turn it into a whole landscape.

Theli-at found the first ones on Fractal Forums in 2011, and Knighty made them into a formula of their own, which I included in [Fragmentarium](https://github.com/Syntopia/Fragmentarium/tree/master/Fragmentarium-Source/Examples/Knighty%20Collection). Here you are not looking at an object from the outside, but standing in the middle of it. Some of the places are examples from Fragmentarium, others are new variations, and all of them slowly change as you watch.`,
    chapters: [['Spine', ''], ['Grotto', ''], ['Reef', ''], ['Windows', ''], ['Beams', '']], hint: 'Drag to look around. Scroll to look closer.' },
  { id: 'attractors', group: 'Projects', year: 2018, title: 'Strange Attractors', world: 'attractor', pale: true, links: [['app', 'Web app', 'Strange Attractors', 'https://syntopia.github.io/StrangeAttractors/'], ['github', 'GitHub', 'StrangeAttractors', 'https://github.com/Syntopia/StrangeAttractors']],
    intro: `Another small spare-time project: a [web app](https://syntopia.github.io/StrangeAttractors/) for exploring strange attractors and drawing them as smooth tubes in 3D.

A strange attractor comes from a few simple equations that say how a point moves from one moment to the next. The path never repeats itself, yet it always stays within the same intricate shape. Two paths that start almost together soon drift far apart, which is why these systems are called chaotic.`,
    chapters: [['TSUCS1', ''], ['Aizawa', ''], ['Halvorsen', '']], hint: 'Drag to turn. Scroll to move closer.' },
  { id: 'kifs', group: 'Explorations', year: 2010, title: 'Kaleidoscopic IFS', world: 'kifs', links: [['blog', 'Blog post', 'Folding Space II', 'https://blog.hvidtfeldts.net/index.php/2010/06/folding-space-ii-kaleidoscopic-fractals/']],
    intro: `Kaleidoscopic Iterated Function Systems are one of my favorite classes of systems. They appeared on Fractal Forums in 2010, introduced by Knighty, and are nothing but simple, repeated folds: mirror space in a few planes, turn it, scale it up, and do the same again.

On their own, the folds often look neat and artificial. But if you add a bit of noise, they can become very interesting, almost as if they had grown. Skeleton and Kungsgatan are two of my old examples from [Fragmentarium](https://github.com/Syntopia/Fragmentarium/tree/master/Fragmentarium-Source/Examples/Kaleidoscopic%20IFS). Changing the turns inside each round has a similar effect: the Octahedron starts out perfectly regular and slowly loses its shape.`,
    chapters: [['Skeleton', ''], ['Skeleton, turning', ''], ['Kungsgatan', ''], ['Kungsgatan with noise', ''], ['Octahedron, turning', '']], stay: [14, 30, 14, 14, 36], hint: 'Drag to turn. Scroll to move closer.' },
];
