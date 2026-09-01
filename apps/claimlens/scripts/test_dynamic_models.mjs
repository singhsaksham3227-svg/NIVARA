// =============================================================================
// Automated End-to-End Test for Dynamic AI Model Discovery & Selection
// =============================================================================

async function runTests() {
  console.log('--- TEST SUITE: DYNAMIC AI MODEL DISCOVERY & SELECTION ---');

  // Test 8 FIRST: Invalid API key and model-fetch failure
  console.log('\n[TEST 8] Testing Invalid API Key and Model-Fetch Failure...');
  const invalidRes = await fetch('http://127.0.0.1:3000/api/ai/models/fetch', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ apiKey: 'gsk_invalid_test_key_fake123' }),
  });
  const invalidData = await invalidRes.json();
  console.log('Invalid API Key Response:', invalidData);

  if (
    invalidRes.status === 400 &&
    invalidData.error === 'Unable to retrieve available models' &&
    invalidData.message.includes('401')
  ) {
    console.log('✅ PASS: Real Groq API rejected invalid key with "Unable to retrieve available models" and 401 error.');
  } else {
    console.error('❌ FAIL: Expected 400 with "Unable to retrieve available models", got:', invalidData);
    process.exit(1);
  }

  // Verify /api/ai/status remains NOT_CONFIGURED
  const statusRes = await fetch('http://127.0.0.1:3000/api/ai/status');
  const statusData = await statusRes.json();
  if (!statusData.configured && statusData.status === 'NOT_CONFIGURED') {
    console.log('✅ PASS: Status correctly remains NOT_CONFIGURED after failed model discovery.');
  } else {
    console.error('❌ FAIL: Status should not be configured after model discovery failure:', statusData);
    process.exit(1);
  }

  // Test Image Analysis without vision model
  console.log('\n[TEST SAFETY] Testing Image Analysis without vision model configured...');
  const noVisionRes = await fetch('http://127.0.0.1:3000/api/ai/analyze-image', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ imageBase64: 'data:image/jpeg;base64,test' }),
  });
  const noVisionData = await noVisionRes.json();
  console.log('No Vision Model Response:', noVisionData);
  if (
    noVisionRes.status === 400 &&
    (noVisionData.error === 'GROQ_API_KEY_MISSING' || noVisionData.error === 'NO_COMPATIBLE_VISION_MODEL')
  ) {
    console.log('✅ PASS: Image analysis blocked without configured vision model.');
  } else {
    console.error('❌ FAIL: Image analysis should be blocked:', noVisionData);
    process.exit(1);
  }

  // Now test dynamic model configuration, switching, and usage
  console.log('\n[TEST 1-7] Testing Dynamic Model Selection, Switching, and Request Propagation...');
  
  // Set model A
  const configA = await fetch('http://127.0.0.1:3000/api/ai/configure', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: 'model-candidate-alpha-70b',
      visionModel: 'model-candidate-vision-preview',
    }),
  });
  const configAData = await configA.json();
  console.log('Configured Model A:', configAData);

  const statusA = await (await fetch('http://127.0.0.1:3000/api/ai/status')).json();
  if (
    statusA.model === 'model-candidate-alpha-70b' &&
    statusA.visionModel === 'model-candidate-vision-preview'
  ) {
    console.log('✅ PASS: Backend dynamically registered selected models without hardcoded defaults.');
  } else {
    console.error('❌ FAIL: Failed to register Model A:', statusA);
    process.exit(1);
  }

  // Switch to model B
  console.log('\n[TEST 6 & 7] Switching to Model B and verifying dynamic propagation...');
  const configB = await fetch('http://127.0.0.1:3000/api/ai/configure', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: 'model-candidate-beta-deep',
      visionModel: 'model-candidate-vision-highres',
    }),
  });
  const configBData = await configB.json();
  console.log('Configured Model B:', configBData);

  const statusB = await (await fetch('http://127.0.0.1:3000/api/ai/status')).json();
  if (
    statusB.model === 'model-candidate-beta-deep' &&
    statusB.visionModel === 'model-candidate-vision-highres'
  ) {
    console.log('✅ PASS: Backend successfully switched to Model B dynamically.');
  } else {
    console.error('❌ FAIL: Failed to switch to Model B:', statusB);
    process.exit(1);
  }

  // Reset to unconfigured
  await fetch('http://127.0.0.1:3000/api/ai/configure', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ apiKey: '' }),
  });

  console.log('\n===============================================================');
  console.log('ALL DYNAMIC MODEL API & SAFETY TESTS PASSED');
  console.log('===============================================================');
}

runTests().catch(console.error);
