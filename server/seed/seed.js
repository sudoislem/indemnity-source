import { config } from '../src/config.js';
import { auth, db, FieldValue, GeoPoint, Timestamp } from '../src/firebase.js';
import { getPlaceNames } from '../src/data/wilayas.js';
import { buildClaimFixtures, demoAccounts } from './fixtures.js';

function toDate(value) {
  return value instanceof Date ? value : new Date(value);
}

async function clearEmulators() {
  const { projectId, authEmulatorHost, firestoreEmulatorHost } = config.firebase;
  const calls = [
    `http://${authEmulatorHost}/emulator/v1/projects/${projectId}/accounts`,
    `http://${firestoreEmulatorHost}/emulator/v1/projects/${projectId}/databases/(default)/documents`
  ];
  for (const url of calls) {
    try {
      const response = await fetch(url, { method: 'DELETE' });
      if (!response.ok && response.status !== 404) {
        console.warn(`Clear endpoint returned ${response.status}: ${url}`);
      }
    } catch (error) {
      console.warn(`Could not clear emulator at ${url}: ${error.message}`);
    }
  }
}

function searchTextFor(claim) {
  return [
    claim.claimCode,
    claim.citizen.firstName,
    claim.citizen.lastName,
    claim.citizen.email,
    claim.commune.en,
    claim.commune.fr,
    claim.commune.ar,
    claim.wilaya.en,
    claim.wilaya.fr,
    claim.wilaya.ar,
    claim.category
  ]
    .filter(Boolean)
    .join(' ')
    .toLowerCase();
}

async function seed() {
  if (!config.firebase.useEmulators) {
    if (process.env.SEED_CLOUD !== 'true') {
      throw new Error('Set SEED_CLOUD=true to seed the hosted Firebase project. The script does not clear existing cloud data.');
    }
    console.log('Seeding hosted Firebase project (existing data is kept)...');
  } else {
    console.log('Clearing emulator data...');
    await clearEmulators();
  }

  const accounts = [];
  for (const account of demoAccounts) {
    const place = getPlaceNames(account.wilayaCode, account.communeCode);
    if (!place) {
      throw new Error(`Invalid wilaya or commune for ${account.email}`);
    }
    const fullName = `${account.firstName} ${account.lastName}`.trim();
    const userRecord = await auth.createUser({
      email: account.email,
      password: account.password,
      emailVerified: true,
      displayName: fullName
    });
    await auth.setCustomUserClaims(userRecord.uid, { role: account.role });
    const now = Timestamp.now();
    const profile = {
      uid: userRecord.uid,
      role: account.role,
      firstName: account.firstName,
      lastName: account.lastName,
      displayName: fullName,
      username: account.username,
      email: account.email,
      phone: account.phone,
      dateOfBirth: account.dateOfBirth,
      wilayaCode: account.wilayaCode,
      communeCode: account.communeCode,
      wilaya: place.wilaya,
      commune: place.commune,
      disabled: false,
      createdAt: now,
      updatedAt: now
    };
    await db.collection('users').doc(userRecord.uid).set(profile);
    await db.collection('usernames').doc(account.username).set({
      uid: userRecord.uid,
      updatedAt: FieldValue.serverTimestamp()
    });
    accounts.push({ ...account, uid: userRecord.uid, fullName });
    console.log(`Created ${account.role}: ${account.email}`);
  }

  const citizens = accounts.filter((account) => account.role === 'citizen');
  const admin = accounts.find((account) => account.role === 'super_admin');
  const employee = accounts.find((account) => account.role === 'employee');
  const now = new Date();
  const fixtures = buildClaimFixtures(citizens, now);
  const totals = { queued: 0, resolved: 0, refused: 0 };

  for (const fixture of fixtures) {
    const owner = fixture.citizen;
    const place = getPlaceNames(fixture.wilayaCode, fixture.communeCode);
    const claimRef = db.collection('claims').doc();
    const createdAt = Timestamp.fromDate(fixture.createdAt);
    const decidedAt = fixture.decidedAt ? Timestamp.fromDate(fixture.decidedAt) : null;
    const decisionActor = fixture.resolvedByIndex === 0 ? admin : employee;
    const updatedAt = decidedAt || createdAt;
    let historyRefusalReason = fixture.originalRefusalReason;
    const data = {
      claimCode: fixture.claimCode,
      uid: owner.uid,
      citizen: {
        firstName: owner.firstName,
        lastName: owner.lastName,
        email: owner.email,
        phone: owner.phone
      },
      category: fixture.category,
      description: fixture.description,
      wilayaCode: fixture.wilayaCode,
      communeCode: fixture.communeCode,
      wilaya: place.wilaya,
      commune: place.commune,
      location: new GeoPoint(fixture.latitude, fixture.longitude),
      requestedAmount: fixture.requestedAmount,
      approvedAmount: fixture.approvedAmount,
      status: fixture.status,
      refusalReason: fixture.refusalReason,
      appealMessage: fixture.appealMessage,
      appealCount: fixture.appealCount,
      photos: [],
      searchText: '',
      createdAt,
      updatedAt
    };
    data.searchText = searchTextFor(data);
    if (fixture.status === 'resolved' && decidedAt) {
      data.resolvedAt = decidedAt;
      data.decidedAt = decidedAt;
      data.resolvedBy = decisionActor.uid;
    }
    if (fixture.status === 'refused' && decidedAt) {
      data.decidedAt = decidedAt;
      data.resolvedBy = decisionActor.uid;
    }
    if (fixture.hasAppeal) {
      data.appealMessage = fixture.appealMessage;
      data.appealCount = 1;
      data.refusalReason = '';
      data.updatedAt = decidedAt;
    }
    const batch = db.batch();
    batch.set(claimRef, data);
    batch.set(db.collection('claimCodes').doc(fixture.claimCode), {
      claimCode: fixture.claimCode,
      createdAt
    });
    batch.set(claimRef.collection('history').doc(), {
      action: 'submitted',
      status: 'queued',
      actorUid: owner.uid,
      actorRole: 'citizen',
      actorName: owner.fullName,
      at: createdAt
    });
    batch.set(db.collection('auditLogs').doc(), {
      actorUid: owner.uid,
      actorEmail: owner.email,
      actorRole: 'citizen',
      action: 'claim.submitted',
      targetType: 'claim',
      targetId: claimRef.id,
      targetLabel: fixture.claimCode,
      metadata: {
        category: fixture.category,
        wilayaCode: fixture.wilayaCode,
        requestedAmount: fixture.requestedAmount,
        photoCount: 0
      },
      ip: '127.0.0.1',
      userAgent: 'seed-script',
      createdAt
    });
    if (fixture.hasAppeal && decidedAt) {
      const appealedAt = Timestamp.fromMillis(Math.min(now.getTime() - 3600000, decidedAt.toMillis() + 43200000));
      batch.set(claimRef.collection('history').doc(), {
        action: 'refused',
        status: 'refused',
        actorUid: decisionActor.uid,
        actorRole: decisionActor.role,
        actorName: decisionActor.fullName,
        reason: historyRefusalReason,
        at: decidedAt
      });
      batch.set(claimRef.collection('history').doc(), {
        action: 'appealed',
        status: 'queued',
        actorUid: owner.uid,
        actorRole: 'citizen',
        actorName: owner.fullName,
        note: fixture.appealMessage,
        at: appealedAt
      });
      batch.set(db.collection('auditLogs').doc(), {
        actorUid: decisionActor.uid,
        actorEmail: decisionActor.email,
        actorRole: decisionActor.role,
        action: 'claim.refused',
        targetType: 'claim',
        targetId: claimRef.id,
        targetLabel: fixture.claimCode,
        metadata: { reason: historyRefusalReason },
        ip: '127.0.0.1',
        userAgent: 'seed-script',
        createdAt: decidedAt
      });
      batch.set(db.collection('auditLogs').doc(), {
        actorUid: owner.uid,
        actorEmail: owner.email,
        actorRole: 'citizen',
        action: 'claim.appealed',
        targetType: 'claim',
        targetId: claimRef.id,
        targetLabel: fixture.claimCode,
        metadata: { appealCount: 1, addedPhotos: 0, removedPhotos: 0 },
        ip: '127.0.0.1',
        userAgent: 'seed-script',
        createdAt: appealedAt
      });
      batch.set(db.collection('notifications').doc(), {
        userId: owner.uid,
        type: 'status_changed',
        data: {
          claimCode: fixture.claimCode,
          status: 'queued',
          reason: fixture.appealMessage
        },
        read: false,
        createdAt: appealedAt
      });
      data.updatedAt = appealedAt;
      batch.update(claimRef, { updatedAt: appealedAt });
    } else if ((fixture.status === 'resolved' || fixture.status === 'refused') && decidedAt) {
      const isResolved = fixture.status === 'resolved';
      batch.set(claimRef.collection('history').doc(), {
        action: isResolved ? 'resolved' : 'refused',
        status: fixture.status,
        actorUid: decisionActor.uid,
        actorRole: decisionActor.role,
        actorName: decisionActor.fullName,
        reason: isResolved ? '' : fixture.refusalReason,
        at: decidedAt
      });
      batch.set(db.collection('auditLogs').doc(), {
        actorUid: decisionActor.uid,
        actorEmail: decisionActor.email,
        actorRole: decisionActor.role,
        action: isResolved ? 'claim.resolved' : 'claim.refused',
        targetType: 'claim',
        targetId: claimRef.id,
        targetLabel: fixture.claimCode,
        metadata: isResolved
          ? { approvedAmount: fixture.approvedAmount }
          : { reason: fixture.refusalReason },
        ip: '127.0.0.1',
        userAgent: 'seed-script',
        createdAt: decidedAt
      });
      batch.set(db.collection('notifications').doc(), {
        userId: owner.uid,
        type: 'status_changed',
        data: {
          claimCode: fixture.claimCode,
          status: fixture.status,
          ...(isResolved ? { amount: fixture.approvedAmount } : { reason: fixture.refusalReason })
        },
        read: fixture.index % 3 === 0,
        createdAt: decidedAt
      });
    }
    if (fixture.internalNote) {
      batch.set(claimRef.collection('notes').doc(), {
        text: fixture.internalNote,
        visibility: 'internal',
        authorUid: decisionActor.uid,
        authorName: decisionActor.fullName,
        createdAt: decidedAt || createdAt
      });
    }
    if (fixture.citizenNote) {
      batch.set(claimRef.collection('notes').doc(), {
        text: fixture.citizenNote,
        visibility: 'citizen',
        authorUid: employee.uid,
        authorName: employee.fullName,
        createdAt: decidedAt || createdAt
      });
    }
    await batch.commit();
    totals[fixture.status] += 1;
  }

  const contacts = [
    {
      name: 'Rachid Benali',
      email: 'rachid.benali@example.dz',
      subject: 'Question about a claim from Tizi Ouzou',
      message: 'My brother submitted a claim last week but did not receive a confirmation email. Can you check if the claim was recorded?'
    },
    {
      name: 'Sofia Larbi',
      email: 'sofia.larbi@example.dz',
      subject: 'Partnership with a local fire safety association',
      message: 'Our association helps villages document fire damage. We would like to learn how to guide families through the platform.'
    }
  ];
  for (const contact of contacts) {
    await db.collection('contactMessages').add({
      ...contact,
      createdAt: FieldValue.serverTimestamp(),
      ip: '127.0.0.1',
      userAgent: 'seed-script'
    });
  }

  const summary = {
    accounts: accounts.length,
    citizens: citizens.length,
    claims: fixtures.length,
    totals,
    wilayas: new Set(fixtures.map((item) => item.wilayaCode)).size
  };
  console.log('Seed complete.');
  console.log(JSON.stringify(summary));
  console.log('Demo accounts:');
  console.log('  Super admin: admin@indemnity.dz / Admin#2026');
  console.log('  Employee:    employee@indemnity.dz / Employee#2026');
  console.log('  Citizen:     citizen@indemnity.dz / Citizen#2026');
}

seed()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
