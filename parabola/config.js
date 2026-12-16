// DM-PARAB-01 · ΡΥΘΜΙΣΗ (ίδιο Apps Script και ίδιο POST με τον χαρταετό)
// Επικολλήστε ανάμεσα στα εισαγωγικά το URL του Google Apps Script (Web app, τελειώνει σε /exec).
// Κενό = τίποτα δεν στέλνεται· η προσομοίωση δουλεύει κανονικά, ο κοινός πίνακας δεν ενημερώνεται.
window.KITE_ENDPOINT = 'https://script.google.com/macros/s/AKfycby2vU-RMJyFejOwnptl2Lacj2UqLdz9kdiUEnheY5qx2PFBPruLP4mYJWvpc2UsP-pM/exec';

// Σύνδεσμος συμπλήρωσης του POST ερωτηματολογίου (Google Forms → «Αποστολή» → εικονίδιο συνδέσμου).
// ΟΧΙ ο σύνδεσμος επεξεργασίας (…/edit). Κενό = δεν εμφανίζεται κουμπί.
window.KITE_POST_URL = 'https://docs.google.com/forms/d/e/1FAIpQLSe0bMkZW05-QVPfhxT893-xB1QOZeuLv4thpKzZ0wjxRt9iaw/viewform';
