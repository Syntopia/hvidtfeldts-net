import * as S from './shaders.js';
import { Reaction, Physarum } from './sims.js';
import { Structure, Attractor } from './geo.js';
export const WORLDS = { mandelbox: S.mandelbox, bulb: S.bulb, julia: S.julia, polytopes: S.polytopes, reaction: c => new Reaction(c), physarum: c => new Physarum(c), structure: c => new Structure(c), knots: S.knots, platonic: S.platonic, kifs: S.kifs, kleinian: S.kleinian, attractor: c => new Attractor(c) };
