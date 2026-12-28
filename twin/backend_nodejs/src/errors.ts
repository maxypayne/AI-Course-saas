export class HttpError extends Error {
  constructor(public readonly status: number, message: string) {
    super(message);
  }
}

export class ExerciseNotImplementedError extends HttpError {
  constructor(exercise: string) {
    super(501, `Exercice à compléter : ${exercise}. Voir le guide Day 2 Node.js.`);
  }
}
