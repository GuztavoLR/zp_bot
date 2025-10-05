import firebase from "../config/firebase";


class QuotesFirebaseDataService {
   db : any;

  constructor(key :string) {
    this.db = firebase.ref(`/quotes-${key}`);
  }

  getAll() {
    return this.db;
  }

  create(data) {
    return this.db.push(data);
  }

  update(key, value) {
    return this.db.child(key).update(value);
  }

  delete(key) {
    return this.db.child(key).remove();
  }

  deleteAll() {
    return this.db.remove();
  }
}

export default QuotesFirebaseDataService;
