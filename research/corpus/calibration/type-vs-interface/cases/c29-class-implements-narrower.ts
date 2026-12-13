// A class implementing a method with a narrower parameter.
export interface Repository {
  save(entity: { id: string }): void;
}

export class UserRepository implements Repository {
  save(entity: { id: string; email: string }) {
    console.log(entity.email.toLowerCase());
  }
}
