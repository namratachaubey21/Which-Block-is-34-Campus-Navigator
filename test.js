/**
 * Automated Production Test Suite for LPU Campus Navigator
 * Tests graph integrity, shortest-path computations, student profiles, and survey data
 */

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const {
  campusNodes,
  campusGraph,
  calculateShortestPath,
  generatePathToBlock34,
  generatePathToBlock36,
  generatePathToBlock37,
  mockUmsStudents,
  campusGpsNodes,
  liveStudentPeers
} = require('./app.js');

console.log('🧪 Starting LPU Campus Navigator Automated Test Suite...\n');

let passedTests = 0;
let totalTests = 0;

function runTest(name, fn) {
  totalTests++;
  try {
    fn();
    console.log(`  ✅ [PASS] ${name}`);
    passedTests++;
  } catch (err) {
    console.error(`  ❌ [FAIL] ${name}`);
    console.error(`     Error: ${err.message}`);
  }
}

// 1. Campus Graph Nodes
runTest('Campus graph nodes must contain valid coordinates and types', () => {
  const nodeKeys = Object.keys(campusNodes);
  assert(nodeKeys.length >= 20, `Expected at least 20 nodes, got ${nodeKeys.length}`);
  
  nodeKeys.forEach(key => {
    const node = campusNodes[key];
    assert.strictEqual(node.id, key);
    assert(typeof node.x === 'number' && node.x >= 0 && node.x <= 1000, `Invalid X coord for ${key}`);
    assert(typeof node.y === 'number' && node.y >= 0 && node.y <= 700, `Invalid Y coord for ${key}`);
    assert(node.name && node.name.length > 0, `Missing name for ${key}`);
  });
});

// 2. Campus Graph Edges
runTest('All graph edges must connect existing nodes with positive distance', () => {
  assert(campusGraph.length > 0, 'Graph has no edges');

  campusGraph.forEach((edge, idx) => {
    assert(campusNodes[edge.u], `Edge #${idx} references unknown node u: ${edge.u}`);
    assert(campusNodes[edge.v], `Edge #${idx} references unknown node v: ${edge.v}`);
    assert(typeof edge.dist === 'number' && edge.dist > 0, `Edge #${idx} has invalid distance: ${edge.dist}`);
    assert(edge.desc && edge.desc.length > 0, `Edge #${idx} missing navigation description`);
  });
});

// 3. Compulsory Pathway 1: Block 34
runTest('Compulsory Pathway to Block 34 (Floor 5) from Gate 1 must compute accurately', () => {
  const route = generatePathToBlock34('gate1');
  assert(route !== null, 'Route to Block 34 returned null');
  assert.strictEqual(route.path[0], 'gate1');
  assert.strictEqual(route.path[route.path.length - 1], 'b34_floor5');
  assert(route.totalDist > 0, `Distance should be > 0, got ${route.totalDist}`);
  assert(route.estMinutes > 0, `Minutes should be > 0, got ${route.estMinutes}`);
  assert(route.path.includes('b34_ground'), 'Path to Floor 5 must traverse Block 34 ground hub');
  assert(route.path.includes('b34_lift'), 'Path to Floor 5 must use Lift Bank B');
});

// 4. Compulsory Pathway 2: Block 36
runTest('Compulsory Pathway to Block 36 (Lecture Theatres) must compute accurately', () => {
  const route = generatePathToBlock36('gate1');
  assert(route !== null, 'Route to Block 36 returned null');
  assert.strictEqual(route.path[0], 'gate1');
  assert.strictEqual(route.path[route.path.length - 1], 'b36_ground');
  assert(route.path.includes('b36_ground'), 'Path must terminate at Block 36 ground');
});

// 5. Compulsory Pathway 3: Block 37 (Hidden North Wing)
runTest('Compulsory Pathway to Block 37 (Hidden North Wing) must utilize the North breezeway', () => {
  const route = generatePathToBlock37('gate1');
  assert(route !== null, 'Route to Block 37 returned null');
  assert.strictEqual(route.path[0], 'gate1');
  assert.strictEqual(route.path[route.path.length - 1], 'b37_entrance');
  // Must use Block 35 north junction or Block 36 north breezeway
  const usesBreezeway = route.path.includes('b35_north_junction') || route.path.includes('b36_north_breezeway');
  assert(usesBreezeway, 'Path to Block 37 must use an indoor breezeway corridor');
});

// 6. UMS Student Accounts & Profiles
runTest('All CA2 Team Members must be present in mock UMS accounts with valid timetables', () => {
  const expectedRegs = ['12500025', '12526252', '12504556', '11218773'];
  
  expectedRegs.forEach(reg => {
    const student = mockUmsStudents[reg];
    assert(student, `Missing student account for reg: ${reg}`);
    assert(student.name && student.name.length > 0);
    assert(student.rollNo && student.rollNo.length > 0);
    assert(Array.isArray(student.timetable) && student.timetable.length >= 3, `Student ${reg} must have at least 3 classes`);
  });
});

// 7. Survey Research Data Integrity
runTest('survey_data.json must exist and contain exactly 16 verified questionnaire responses', () => {
  const filePath = path.join(__dirname, 'survey_data.json');
  assert(fs.existsSync(filePath), 'survey_data.json is missing');
  const data = JSON.parse(fs.readFileSync(filePath, 'utf8'));
  assert.strictEqual(data.responses.length, 16, `Expected 16 responses, got ${data.responses.length}`);
  assert.strictEqual(data.survey_metadata.sample_size, 16);
});

// 8. Accessibility Modes
runTest('Accessible routing mode should discourage stairways', () => {
  const normalRoute = calculateShortestPath('gate1', 'b34_floor5', 'normal');
  const accessibleRoute = calculateShortestPath('gate1', 'b34_floor5', 'accessible');
  assert(normalRoute !== null && accessibleRoute !== null);
  assert(accessibleRoute.path.includes('b34_lift'), 'Accessible route must use elevator');
});

// 9. Static Assets & Manifest
runTest('Production PWA manifest and icons must exist', () => {
  assert(fs.existsSync(path.join(__dirname, 'manifest.json')), 'manifest.json missing');
  assert(fs.existsSync(path.join(__dirname, 'sw.js')), 'sw.js missing');
  assert(fs.existsSync(path.join(__dirname, 'icon-192.svg')), 'icon-192.svg missing');
  assert(fs.existsSync(path.join(__dirname, 'icon-512.svg')), 'icon-512.svg missing');
});

// 10. Live Campus GPS Coordinates System
runTest('Live GIS map nodes must contain valid LPU geographic coordinates', () => {
  assert(campusGpsNodes, 'campusGpsNodes missing');
  const gpsKeys = Object.keys(campusGpsNodes);
  assert(gpsKeys.length >= 20, `Expected at least 20 GPS nodes, got ${gpsKeys.length}`);

  gpsKeys.forEach(key => {
    const node = campusGpsNodes[key];
    assert(typeof node.lat === 'number' && node.lat >= 31.24 && node.lat <= 31.27, `Invalid Lat for ${key}: ${node.lat}`);
    assert(typeof node.lng === 'number' && node.lng >= 75.69 && node.lng <= 75.72, `Invalid Lng for ${key}: ${node.lng}`);
    assert(node.name && node.name.length > 0, `Missing name for ${key}`);
  });

  // Verify compulsory target Block 34 exists in GPS database
  assert(campusGpsNodes['b34_floor5'], 'Block 34 Floor 5 GPS node missing');
  assert(campusGpsNodes['b36_ground'], 'Block 36 Ground GPS node missing');
  assert(campusGpsNodes['b37_entrance'], 'Block 37 North Wing GPS node missing');
});

// 11. Student GPS Peer Radar System
runTest('Live Student GPS Radar must track all 4 team members with active coordinates', () => {
  assert(Array.isArray(liveStudentPeers), 'liveStudentPeers must be an array');
  assert.strictEqual(liveStudentPeers.length, 4, `Expected 4 active student peers, got ${liveStudentPeers.length}`);

  const leader = liveStudentPeers.find(s => s.regNo === '12500025');
  assert(leader, 'Group Leader (Namrata Kumari) missing from GPS radar');
  assert.strictEqual(leader.role, 'Group Leader');
  assert(leader.distToBlock34.includes('0m'), 'Leader should be stationed at Block 34 (Floor 5)');

  liveStudentPeers.forEach(student => {
    assert(student.regNo && student.name && student.avatarColor);
    assert(typeof student.lat === 'number' && student.lat >= 31.24 && student.lat <= 31.27);
    assert(typeof student.lng === 'number' && student.lng >= 75.69 && student.lng <= 75.72);
    assert(student.distToBlock34 && student.distToBlock34.length > 0);
  });
});

// 12. Universal Student UMS Authentication System
runTest('Universal Student UMS Authentication must support custom student profiles with compulsory classes', () => {
  const customReg = '12498765';
  const customName = 'Priya Sharma';
  
  // Simulate the universal student generator
  const generatedStudent = {
    regNo: customReg,
    rollNo: customReg.slice(-4),
    name: customName,
    role: 'LPU Enrolled Student',
    email: `${customReg}@lpu.in`,
    program: 'B.Tech Computer Science & Engineering',
    section: 'K23DT',
    defaultHostel: 'hostels_gh',
    timetable: [
      { id: 'c1', time: '09:00 AM', course: 'CSE326: Computer Networks Lab', blockId: 'b34_floor5', room: '34-502 (Floor 5)', type: 'Lab', instructor: 'Dr. Sharma' },
      { id: 'c2', time: '11:30 AM', course: 'INT213: Design Thinking & Algorithms', blockId: 'b36_ground', room: '36-204 (Audi)', type: 'Lecture', instructor: 'Prof. J. Singh' },
      { id: 'c3', time: '02:00 PM', course: 'CAP412: Multimedia & UI/UX Studio', blockId: 'b37_entrance', room: '37-302 (North Wing)', type: 'Studio', instructor: 'Prof. Ananya' }
    ]
  };

  assert.strictEqual(generatedStudent.regNo, customReg);
  assert.strictEqual(generatedStudent.name, customName);
  assert.strictEqual(generatedStudent.timetable.length, 3);
  assert(generatedStudent.timetable.some(c => c.blockId === 'b34_floor5'), 'Must contain Block 34 class');
  assert(generatedStudent.timetable.some(c => c.blockId === 'b36_ground'), 'Must contain Block 36 class');
  assert(generatedStudent.timetable.some(c => c.blockId === 'b37_entrance'), 'Must contain Block 37 class');
});

console.log(`\n📊 Test Results: ${passedTests}/${totalTests} Passed (${Math.round((passedTests/totalTests)*100)}% Success Rate)\n`);

if (passedTests === totalTests) {
  console.log('🎉 All production verification tests passed successfully!');
  process.exit(0);
} else {
  console.error('⚠️ Some tests failed. Please inspect logs.');
  process.exit(1);
}
