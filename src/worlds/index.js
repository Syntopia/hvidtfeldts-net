import * as S from './shaders.js';
import { Reaction, Physarum } from './sims.js';
import { Structure, Attractor, Hopf } from './geo.js';
export const WORLDS = { mandelbox: S.mandelbox, bulb: S.bulb, julia: S.julia, apollonian: S.apollonian, polytopes: S.polytopes, hyperbolic: S.hyperbolic, quasi: S.quasi, reaction: c => new Reaction(c), physarum: c => new Physarum(c), structure: c => new Structure(c), knots: S.knots, platonic: S.platonic, attractor: c => new Attractor(c), hopf: c => new Hopf(c) };
