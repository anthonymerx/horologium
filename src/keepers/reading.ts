/**
 * Constitution of the Athenians 67.2-4 as printed by Kenyon (Oxford, 1920), with his brackets:
 * [ ] letters restored in a gap, ⟨ ⟩ letters added by an editor. New English translation.
 */
export interface Note {
  readonly id: string;
  readonly greek: string;
  readonly gloss: string;
}

export const NOTES: readonly Note[] = [
  {
    id: 'klepsydra',
    greek: 'κλεψύδρα',
    gloss: 'water clock; the word is built from κλέπτω, “steal”, and ὕδωρ, “water”.',
  },
  {
    id: 'auliskos',
    greek: 'αὐλίσκος',
    gloss:
      'a small pipe, from αὐλός, “pipe”. Kenyon prints μικρούς, “small”, restored by Sakellarios; Wilcken and Thalheim read ἔκρους, “for outflow”.',
  },
  {
    id: 'chous',
    greek: 'χοῦς',
    gloss:
      'a liquid measure. Young measured the Agora pot’s two choes as 6.44 litres, so about 3.2 litres each.',
  },
  {
    id: 'dekachous',
    greek: 'δεκάχους',
    gloss: '“of ten choes”: the water allowed for the first speech in the largest private suits.',
  },
  {
    id: 'eilechos',
    greek: 'ὁ ἐφ’ ὕδωρ εἰληχώς',
    gloss: '“the man allotted to the water”: a juror chosen by lot to run the clock.',
  },
  {
    id: 'epilambanei',
    greek: 'ἐπιλαμβάνει',
    gloss: '“takes hold of, stops”: he stops the tube while a document is read.',
  },
  {
    id: 'diamemetremene',
    greek: 'διαμεμετρημένη ἡμέρα',
    gloss:
      '“the measured-out day”: in public suits the water for the whole day was shared equally and never stopped.',
  },
  {
    id: 'posideon',
    greek: 'Ποσιδεών',
    gloss:
      'the winter month Poseideon. Its days, the shortest of the year, set the length of the measured day.',
  },
];

const n = (id: string, text: string) =>
  `<button type="button" class="word" data-note="${id}" lang="grc">${text}</button>`;

export const GREEK = [
  {
    section: '2',
    html: `εἰσὶ δὲ ${n('klepsydra', 'κλεψύδραι')} ${n('auliskos', 'αὐλ[ίσκους]')} ἔχουσ[αι μι]κρούς, εἰς ἃς τὸ ὕδωρ ἐγχέουσι, πρὸς ὃ δεῖ λέγειν τὰς δίκας. δίδοται ⟨δὲ⟩ ${n('dekachous', 'δεκάχους')} ταῖς ὑπὲρ πεντακισχιλίας, καὶ τρίχους τῷ δ[ευτέρῳ] λόγῳ, ἑπτάχους δὲ ταῖς μέχρι πεντακισχιλίων καὶ ${n('chous', 'δίχους')}, [πεν]τάχους δὲ τα[ῖς] ἐν[τὸ]ς [ᾱ] καὶ δίχους, ἑξάχους δὲ ταῖς διαδικασίαις,`,
    english:
      'There are water clocks with small tubes, into which they pour the water by which the cases are to be argued. Ten choes are given for suits over five thousand drachmas, and three for the second speech; seven for suits up to five thousand, and two; five for suits within one thousand, and two; six for rival claims,',
  },
  {
    section: '3',
    html: `⟨αἷς⟩ [ὕστ]ερον λόγος οὐκ ἔσ[τιν οὐ]δεί[ς. ὁ] δ’ ${n('eilechos', 'ἐ[φ’ ὕδ]ωρ [εἰ]λη[χ]ὼς')} ${n('epilambanei', 'ἐπιλαμβάνει')} τὸν α[ὐλίσκον ὅταν ψήφισμα ἢ] νόμον ἢ μαρ[τυρίαν ἢ σύμβολον ὁ γραμμ]ατεὺς ἀναγι[γνώσκειν μέλλῃ· ὅταν δὲ] ᾖ [πρὸς] ${n('diamemetremene', 'διαμεμετρη[μένην τὴν ἡμέρα]ν')} ὁ [ἀγών, τότ]ε δὲ οὐκ ἐπιλαμβ[άνει αὐτόν, ἀλλὰ δίδοτα]ι τὸ [ἴσο]ν ὕδωρ τῷ τε κα[τηγοροῦντι καὶ τῷ ἀπο]λογ[ουμ]ένῳ.`,
    english:
      'in which there is no second speech. The man allotted to the water stops the tube whenever the clerk is about to read a decree, a law, a deposition or a contract. But when the trial runs against a measured day, he does not stop it: the prosecutor and the defendant are given equal water.',
  },
  {
    section: '4',
    html: `διαμετ[ρεῖται δὲ πρὸς τὰς ἡμέ]ρα[ς το]ῦ ${n('posideon', 'Ποσιδεῶνος')} [μηνός …`,
    english:
      'The day is measured against the days of the month Poseideon … (the rest of the section is too damaged to translate).',
  },
] as const;
