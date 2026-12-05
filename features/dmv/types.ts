export type DmvQuestion = {
  id: string;
  legacyId: string;
  conceptId: string | null;
  category: string;
  questionText: string;
  questionTextEn: string | null;
  imageUrl: string | null;
  options: string[];
  optionsEn: string[] | null;
  correctAnswerIndex: number;
  correctAnswer: string;
  correctAnswerEn: string | null;
  explanation: string | null;
  explanationEn: string | null;
  difficulty: string | null;
  tags: string[];
  isRoadSign: boolean;
  sortOrder: number;
};

export type DmvQuestionBank = {
  questions: DmvQuestion[];
  source: "audited_json" | "empty";
  sourceVersion: string | null;
  disclaimer: string;
};
