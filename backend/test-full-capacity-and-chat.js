const http = require('http');

function request(options, body = null) {
  return new Promise((resolve, reject) => {
    const req = http.request(options, (res) => {
      let data = '';
      res.on('data', (chunk) => (data += chunk));
      res.on('end', () => {
        try {
          const parsed = data ? JSON.parse(data) : {};
          resolve({ status: res.statusCode, data: parsed, headers: res.headers });
        } catch (e) {
          resolve({ status: res.statusCode, raw: data });
        }
      });
    });
    req.on('error', reject);
    if (body) {
      req.write(typeof body === 'string' ? body : JSON.stringify(body));
    }
    req.end();
  });
}

async function runTests() {
  console.log('=== STARTING COMPLETE SUPERVISOR CAPACITY & CHAT VERIFICATION ===\n');
  const timestamp = Date.now();

  // 1. Register a Supervisor
  const supEmail = `cap_sup_${timestamp}@farmops.test`;
  const supPhone = '9' + String(timestamp).slice(-9);
  console.log('1. Registering Supervisor:', supEmail);
  const supReg = await request({
    hostname: 'localhost',
    port: 3000,
    path: '/api/auth/register',
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
  }, {
    name: 'Dr. Ramesh Agro Expert',
    email: supEmail,
    password: 'Password123!',
    role: 'Supervisor',
    phone: supPhone,
  });

  const supPayload = supReg.data.data || supReg.data;
  const supUser = supPayload.user || supPayload;
  const supId = supUser.id;
  const supToken = supPayload.accessToken || supPayload.token || supPayload.access_token;
  console.log(`✓ Supervisor registered with ID: ${supId}`);

  // 2. Submit Verification & Auto-Approve (to make supervisor discoverable)
  console.log('\n2. Submitting and Approving Supervisor Verification...');
  const verRes = await request({
    hostname: 'localhost',
    port: 3000,
    path: '/api/verifications/submit',
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${supToken}` },
  }, {
    supervisorId: supId,
    fullName: 'Dr. Ramesh Agro Expert',
    email: supEmail,
    phone: supPhone,
    certifications: [
      { name: 'Certified Crop Advisor', description: 'National agronomy board certification', documentUrl: 'cert1.pdf' },
      { name: 'Soil Analyst', description: 'Soil testing & enrichment credential', documentUrl: 'cert2.pdf' }
    ],
  });

  const verId = verRes.data.data ? verRes.data.data.id : verRes.data.id;
  await request({
    hostname: 'localhost',
    port: 3000,
    path: `/api/verifications/${verId}/approve`,
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
  }, { notes: 'Approved for capacity test' });
  console.log('✓ Supervisor verified and approved');

  // 3. Verify 3 Default Plans Provisioned
  console.log('\n3. Verifying default 3-plan structure for supervisor...');
  const plansRes = await request({
    hostname: 'localhost',
    port: 3000,
    path: `/api/plans/supervisor/${supId}`,
    method: 'GET',
  });

  const plans = plansRes.data.data || plansRes.data;
  console.log(`✓ Found ${plans.length} plans:`, plans.map(p => `${p.title} (Cap: ${p.capacity || 3}, Current: ${p.currentFarmers || 0})`));
  if (plans.length !== 3) {
    throw new Error(`Expected exactly 3 plans, found ${plans.length}`);
  }

  // 4. Test Plan Limit: Supervisor cannot have > 3 plans
  console.log('\n4. Testing Plan Limit (Max 3 plans per supervisor)...');
  const extraPlanRes = await request({
    hostname: 'localhost',
    port: 3000,
    path: '/api/plans',
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${supToken}`,
      'x-role': 'Supervisor',
      'x-user-id': String(supId),
    },
  }, {
    supervisorId: supId,
    title: '4th Plan Over Limit',
    description: 'Should not be allowed',
    price: 9999,
  });

  if (extraPlanRes.status === 400) {
    console.log('✓ 4th plan creation successfully rejected by backend:', extraPlanRes.data.message);
  } else {
    throw new Error(`Expected 400 Bad Request for 4th plan, got ${extraPlanRes.status}`);
  }

  // 5. Register 3 Farmers to fill Plan 1 (Standard Plan)
  const plan1 = plans[0];
  console.log(`\n5. Filling Plan 1 (${plan1.title}, ID: ${plan1.id}) with 3 farmers...`);
  
  const farmers = [];
  for (let i = 1; i <= 3; i++) {
    const fEmail = `farmer_${i}_${timestamp}@farmops.test`;
    const fPhone = '8' + String(timestamp).slice(-8) + i;
    const fReg = await request({
      hostname: 'localhost',
      port: 3000,
      path: '/api/auth/register',
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
    }, {
      name: `Farmer ${i} Green`,
      email: fEmail,
      password: 'Password123!',
      role: 'Farmer',
      phone: fPhone,
    });
    const fPayload = fReg.data.data || fReg.data;
    const fUser = fPayload.user || fPayload;
    const fToken = fPayload.accessToken || fPayload.token || fPayload.access_token;

    // Send request for Plan 1
    const reqRes = await request({
      hostname: 'localhost',
      port: 3000,
      path: '/api/supervisions/request',
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${fToken}`,
        'x-role': 'Farmer',
        'x-user-id': String(fUser.id),
      },
    }, {
      farmerId: fUser.id,
      planId: plan1.id,
      requestedStartDate: '2026-09-01',
      notes: `Farmer ${i} notes`,
    });

    const supReqId = reqRes.data.data ? reqRes.data.data.id : reqRes.data.id;

    // Supervisor accepts request
    const acceptRes = await request({
      hostname: 'localhost',
      port: 3000,
      path: `/api/supervisions/${supReqId}/respond`,
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${supToken}`,
        'x-role': 'Supervisor',
        'x-user-id': String(supId),
      },
    }, {
      status: 'accepted'
    });

    farmers.push({ id: fUser.id, name: fUser.name, token: fToken, reqId: supReqId });
    console.log(`✓ Farmer ${i} (${fUser.name}) enrolled into ${plan1.title}`);
  }

  // 6. Check Plan 1 Capacity is now 3/3 (Full)
  console.log('\n6. Checking Plan 1 capacity after 3 acceptances...');
  const updatedPlansRes = await request({
    hostname: 'localhost',
    port: 3000,
    path: `/api/plans/supervisor/${supId}`,
    method: 'GET',
  });
  const updatedPlans = updatedPlansRes.data.data || updatedPlansRes.data;
  const updatedPlan1 = updatedPlans.find(p => p.id === plan1.id);
  console.log(`Plan 1 Capacity: ${updatedPlan1.currentFarmers} / ${updatedPlan1.capacity}, isFull: ${updatedPlan1.isFull}, availableSlots: ${updatedPlan1.availableSlots}`);
  if (updatedPlan1.currentFarmers !== 3 || !updatedPlan1.isFull) {
    throw new Error('Expected Plan 1 to be completely full (3/3)');
  }
  console.log('✓ Plan 1 capacity successfully verified as 3/3 Full');

  // 7. Register 4th Farmer and attempt to apply to full Plan 1
  console.log('\n7. Testing rejection on full plan application (Farmer 4 on Plan 1)...');
  const f4Phone = '7' + String(timestamp).slice(-8) + '4';
  const f4Reg = await request({
    hostname: 'localhost',
    port: 3000,
    path: '/api/auth/register',
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
  }, {
    name: 'Farmer 4 Extra',
    email: `farmer_4_${timestamp}@farmops.test`,
    password: 'Password123!',
    role: 'Farmer',
    phone: f4Phone,
  });
  const f4Payload = f4Reg.data.data || f4Reg.data;
  const f4User = f4Payload.user || f4Payload;
  const f4Token = f4Payload.accessToken || f4Payload.token || f4Payload.access_token;

  const f4ReqRes = await request({
    hostname: 'localhost',
    port: 3000,
    path: '/api/supervisions/request',
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${f4Token}`,
      'x-role': 'Farmer',
      'x-user-id': String(f4User.id),
    },
  }, {
    farmerId: f4User.id,
    planId: plan1.id,
    requestedStartDate: '2026-09-01',
  });

  if (f4ReqRes.status === 400) {
    console.log('✓ Farmer 4 application on full Plan 1 rejected as expected:', f4ReqRes.data.message);
  } else {
    throw new Error(`Expected 400 Bad Request for full plan, got ${f4ReqRes.status}`);
  }

  // 8. Test Chat Authorization
  console.log('\n8. Testing Chat Isolation & Permissions...');
  // Farmer 1 (Accepted) sending message to Supervisor -> MUST SUCCEED
  const chatMsg1 = await request({
    hostname: 'localhost',
    port: 3000,
    path: '/api/messages',
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${farmers[0].token}`,
      'x-role': 'Farmer',
      'x-user-id': String(farmers[0].id),
    },
  }, {
    senderId: farmers[0].id,
    receiverId: supId,
    content: 'Hello supervisor! My Paddy crops are growing nicely.',
  });
  console.log('✓ Accepted Farmer 1 -> Supervisor message status:', chatMsg1.status);
  if (chatMsg1.status !== 201 && chatMsg1.status !== 200) {
    throw new Error(`Expected 201 Created for active farmer chat, got ${chatMsg1.status}`);
  }

  // Farmer 4 (Unassigned) attempting to message Supervisor -> MUST FAIL (403)
  const chatMsgF4 = await request({
    hostname: 'localhost',
    port: 3000,
    path: '/api/messages',
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${f4Token}`,
      'x-role': 'Farmer',
      'x-user-id': String(f4User.id),
    },
  }, {
    senderId: f4User.id,
    receiverId: supId,
    content: 'Can you give me free advice?',
  });
  console.log('✓ Unassigned Farmer 4 -> Supervisor message status:', chatMsgF4.status);
  if (chatMsgF4.status !== 403) {
    throw new Error(`Expected 403 Forbidden for unauthorized chat, got ${chatMsgF4.status}`);
  }

  // 9. Test Supervisor Conversations Endpoint
  console.log('\n9. Testing Supervisor Conversations endpoint...');
  const convRes = await request({
    hostname: 'localhost',
    port: 3000,
    path: `/api/messages/supervisor/${supId}/conversations`,
    method: 'GET',
    headers: {
      'Authorization': `Bearer ${supToken}`,
      'x-role': 'Supervisor',
      'x-user-id': String(supId),
    },
  });
  const conversations = convRes.data.data || convRes.data;
  console.log(`✓ Active supervisor conversations count: ${conversations.length}`);
  console.log('Conversation details:', conversations.map(c => `${c.farmerName} (${c.planTitle}) - Last: "${c.lastMessage?.content || 'None'}"`));
  if (conversations.length !== 3) {
    throw new Error(`Expected 3 active conversations, got ${conversations.length}`);
  }

  // 10. Test Freeing a Slot: Farmer 3 cancels supervision
  console.log('\n10. Testing slot liberation upon cancellation...');
  const cancelRes = await request({
    hostname: 'localhost',
    port: 3000,
    path: `/api/supervisions/${farmers[2].reqId}/cancel`,
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${farmers[2].token}`,
      'x-role': 'Farmer',
      'x-user-id': String(farmers[2].id),
    },
  }, { reason: 'Crop harvested' });
  console.log('✓ Farmer 3 cancelled supervision status:', cancelRes.status);

  // Check Plan 1 capacity is now 2/3 (1 slot open)
  const planAfterCancelRes = await request({
    hostname: 'localhost',
    port: 3000,
    path: `/api/plans/supervisor/${supId}`,
    method: 'GET',
  });
  const planAfterCancel = (planAfterCancelRes.data.data || planAfterCancelRes.data).find(p => p.id === plan1.id);
  console.log(`Plan 1 Capacity after cancel: ${planAfterCancel.currentFarmers} / 3 (Available: ${planAfterCancel.availableSlots}, isFull: ${planAfterCancel.isFull})`);
  if (planAfterCancel.currentFarmers !== 2 || planAfterCancel.availableSlots !== 1 || planAfterCancel.isFull !== false) {
    throw new Error('Expected Plan 1 to have 1 open slot (2/3)');
  }

  // Now Farmer 4 can successfully apply to Plan 1
  console.log('\n11. Farmer 4 applying to liberated slot in Plan 1...');
  const f4NewReqRes = await request({
    hostname: 'localhost',
    port: 3000,
    path: '/api/supervisions/request',
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${f4Token}`,
      'x-role': 'Farmer',
      'x-user-id': String(f4User.id),
    },
  }, {
    farmerId: f4User.id,
    planId: plan1.id,
    requestedStartDate: '2026-09-01',
  });
  console.log('✓ Farmer 4 application status on liberated slot:', f4NewReqRes.status);
  if (f4NewReqRes.status !== 201 && f4NewReqRes.status !== 200) {
    throw new Error(`Expected 201 Created for open slot, got ${f4NewReqRes.status}`);
  }

  console.log('\n======================================================');
  console.log('✅ ALL SUPERVISOR CAPACITY & CHAT TESTS PASSED (100%)');
  console.log('======================================================');
}

runTests().catch(err => {
  console.error('❌ TEST FAILED:', err);
  process.exit(1);
});
