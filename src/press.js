// Where Structure Synth has been written about and used. Shown as typeset cards in its gallery, beside the cover it made.
// pub: who; year: may be left out; title and note: what; go: the words of the link; page: where it leads
export const PRESS = [
  { id: 'press-wired', pub: 'WIRED', year: 2008, title: 'Generated Structures', note: 'By science fiction author and cyberpunk pioneer Bruce Sterling.', go: 'Read on WIRED', page: 'https://www.wired.com/2008/12/generated-struc/' },
  { id: 'press-make', pub: 'Make Magazine', year: 2008, title: 'Structure Synth – Generated Structures', note: 'By Phillip Torrone.', go: 'Read on Make:', page: 'https://makezine.com/article/craft/structure-synth-generated/' },
  { id: 'press-linux-journal', pub: 'Linux Journal', year: 2011, title: 'Turn Your Linux Box Into an Abstract Art Machine', note: 'A dedicated article.', go: 'Read in Linux Journal', page: 'https://www.linuxjournal.com/content/structure-synth-turn-your-linux-box-abstract-art-machine-powerful-tool' },
  { id: 'press-makers-muse', pub: 'Maker’s Muse', year: 2017, title: '3D Printing Impossible Geometries with Structure Synth', note: 'Video, with 1.63 million views and 22,000 likes.', go: 'Watch on YouTube', page: 'https://www.youtube.com/watch?v=1VHV--A9xCc' },
  { id: 'press-tu-dublin', pub: 'Technological University Dublin', title: 'Immersive virtual reality with tactile interaction', note: 'Researchers used Structure Synth to generate the 3D visualizations.', go: 'Read the paper', page: 'https://immersiveanalytics456268596.wordpress.com/wp-content/uploads/2019/04/calabria.pdf' },
  { id: 'press-bremen', pub: 'University of Bremen', year: 2023, title: 'Advanced Computer Graphics: Procedural Modeling', note: 'Structure Synth artwork on the opening slide of the lecture.', go: 'Open the slides', page: 'https://cgvr.informatik.uni-bremen.de/teaching/cg2_23/folien/15%20-%20Procedural%20Modeling.pdf' },
].map(p => ({ ...p, card: true, aspect: 1.45 }));
