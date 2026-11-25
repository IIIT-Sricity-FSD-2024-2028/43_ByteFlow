-- Verifies the two integrity triggers and the unique version constraint.
-- Runs entirely inside a transaction that is rolled back at the end.
\set ON_ERROR_STOP off

BEGIN;

INSERT INTO users (name, email, role, status)
VALUES ('Trig Test','trigtest@example.invalid','Supervisor','PENDING_VERIFICATION')
RETURNING id AS new_uid \gset

INSERT INTO supervisor_verifications (user_id, status)
VALUES (:new_uid, 'PENDING_VERIFICATION')
RETURNING id AS vid \gset

INSERT INTO verification_submissions (verification_id, version, status, submitted_at)
VALUES (:vid, 1, 'PENDING_VERIFICATION', now())
RETURNING id AS sid \gset

\echo '=== 1. UPDATE an immutable submission (expect: exception) ==='
SAVEPOINT s1;
UPDATE verification_submissions SET status='HACKED' WHERE id=:sid;
ROLLBACK TO SAVEPOINT s1;

\echo '=== 2. DELETE an immutable submission (expect: exception) ==='
SAVEPOINT s2;
DELETE FROM verification_submissions WHERE id=:sid;
ROLLBACK TO SAVEPOINT s2;

\echo '=== 3. Insert a document against the submission ==='
INSERT INTO verification_documents
  (verification_id, submission_id, owner_user_id, doc_type, original_name, stored_name, mime_type, size_bytes, sha256)
VALUES
  (:vid, :sid, :new_uid, 'OTHER','a.pdf','trigdoc.pdf','application/pdf',10,repeat('a',64))
RETURNING id AS did \gset

\echo '=== 4. Re-point a submitted document (expect: exception) ==='
SAVEPOINT s3;
UPDATE verification_documents SET submission_id=NULL WHERE id=:did;
ROLLBACK TO SAVEPOINT s3;

\echo '=== 5. Duplicate (verification_id, version) (expect: unique violation) ==='
SAVEPOINT s4;
INSERT INTO verification_submissions (verification_id, version, status, submitted_at)
VALUES (:vid, 1, 'X', now());
ROLLBACK TO SAVEPOINT s4;

\echo '=== 6. Update an UNSUBMITTED document (expect: success) ==='
INSERT INTO verification_documents
  (verification_id, submission_id, owner_user_id, doc_type, original_name, stored_name, mime_type, size_bytes, sha256)
VALUES
  (NULL, NULL, :new_uid, 'OTHER','b.pdf','trigdoc2.pdf','application/pdf',10,repeat('b',64))
RETURNING id AS did2 \gset
UPDATE verification_documents SET submission_id=NULL WHERE id=:did2;

\echo '=== 7. Duplicate idempotency key (expect: unique violation) ==='
SAVEPOINT s5;
INSERT INTO verification_submissions (verification_id, version, status, submitted_at, idempotency_key)
VALUES (:vid, 2, 'X', now(), 'same-key');
INSERT INTO verification_submissions (verification_id, version, status, submitted_at, idempotency_key)
VALUES (:vid, 3, 'X', now(), 'same-key');
ROLLBACK TO SAVEPOINT s5;

\echo '=== TRIGGER CHECKS COMPLETE ==='
ROLLBACK;
