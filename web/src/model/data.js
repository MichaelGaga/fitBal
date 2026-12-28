// MODEL: the exercises, workouts and programs FitBal knows about.

// id, name, true when the left and right side are tracked apart
export const PARTS = [
  ['neck', 'Neck'], ['shoulder', 'Shoulders', true], ['chest', 'Chest'], ['arm', 'Arms', true], ['forearm', 'Forearms', true],
  ['core', 'Core'], ['back', 'Back'], ['lowback', 'Lower back'], ['glute', 'Hips & glutes', true], ['leg', 'Legs', true], ['calf', 'Calves', true],
].map(([id, name, sided]) => ({ id, name, sided: !!sided }));
// Joints get their own colours and stats. Shoulders, hips and neck are in the list above.
export const JOINTS = [['elbow', 'Elbows'], ['wrist', 'Wrists'], ['knee', 'Knees'], ['ankle', 'Ankles']].map(([id, name]) => ({ id, name, sided: true, joint: true }));
export const BODY = [...PARTS, ...JOINTS];
export const PART = Object.fromEntries(BODY.map((p) => [p.id, p]));
export const UPPER = ['neck', 'shoulder', 'chest', 'arm', 'forearm', 'back'];
export const LOWER = ['glute', 'leg', 'calf'];

// name, parts it works, kind of movement, unit (reps unless said), 1 when done one side at a time
const RAW_EX = {
  pushup: ['Push ups',['chest','shoulder','arm'], 'push'],
  pullup: ['Pull ups',['back','arm','forearm'], 'pull'],
  dip: ['Dips',['chest','arm','shoulder'], 'push'],
  squat: ['Squats',['leg','glute'], 'legs'],
  deepsquat: ['Deep squats',['leg','glute'], 'legs'],
  lunge: ['Lunges',['leg','glute'], 'legs','reps',1],
  curl: ['Bicep curls',['arm','forearm'], 'pull'],
  bench: ['Bench press',['chest','shoulder','arm'], 'push'],
  row: ['Rows',['back','arm'], 'pull'],
  lat: ['Lat pulldown',['back','arm'], 'pull'],
  revfly: ['Reverse fly',['shoulder','back'], 'pull'],
  bridge: ['Bridge',['glute','lowback'], 'hinge'],
  legraise: ['Leg raises',['core'], 'core'],
  sideraise: ['Sideways leg raise',['glute'], 'hinge','reps',1],
  situp: ['Sit ups',['core'], 'core'],
  crunch: ['Crunch',['core'], 'core'],
  calfraise: ['Calf raises',['calf'], 'calf','reps',1],
  blade: ['Shoulder blade raises',['back','shoulder'], 'pull'],
  kbpress: ['Kettlebell press',['shoulder','arm'], 'push','reps',1],
  prone: ['Prone trunk push ups',['lowback','chest'], 'hinge'],
  run: ['Run',['leg','calf'], 'legs','m'],
  skip: ['Skip rope',['calf'], 'calf','skips'],
  djab: ['Double jab',['shoulder','arm'], 'punch'],
  jabcross: ['Jab cross',['shoulder','arm'], 'punch'],
  hooks: ['Hooks',['shoulder','arm'], 'punch'],
  upper: ['Uppercuts',['shoulder','arm'], 'punch'],
  teep: ['Teep',['leg','glute','core'], 'kick','reps',1],
  rside: ['Rear sidekick',['leg','glute'], 'kick','reps',1],
  fside: ['Front sidekick',['leg','glute'], 'kick','reps',1],
  inlow: ['Inside low kick',['leg','glute'], 'kick','reps',1],
  outlow: ['Outside low kick',['leg','glute'], 'kick','reps',1],
  body: ['Body kick',['leg','glute','core'], 'kick','reps',1],
  head: ['Head kick',['leg','glute','core'], 'kick','reps',1],
  spinback: ['Spinning back kick',['leg','glute'], 'kick','reps',1],
  spinheel: ['Spinning heel kick',['leg','glute','core'], 'kick','reps',1],
  birddog: ['Bird dog plank',['core','lowback'], 'core','sec',1],
  copen: ['Copenhagen plank',['leg','core'], 'core','sec',1],
  hipext: ['Hip extension',['glute','lowback'], 'hinge','reps',1],
  benthip: ['Bent hip extension',['glute'], 'hinge','reps',1],
  backarm: ['Back extension and arm rotations',['lowback','back'], 'hinge'],
  upback: ['Upper back extension',['back'], 'hinge'],
  plank: ['Plank with straight arms',['core','shoulder'], 'core','sec'],
  scap: ['Scapular push up',['shoulder','back'], 'push'],
  handstand: ['Handstand',['shoulder','arm'], 'push','sec'],
  waist: ['Hands to waist circles',['lowback'], 'hinge'],
  crossarm: ['Cross arm hold',['shoulder'], 'pull','sec',1],
  crossback: ['Cross arm behind hold',['shoulder','arm'], 'pull','sec',1],
  neck: ['Neck up and down',['neck'], 'neck'],
  lbstretch: ['Lower back stretch',['lowback','glute'], 'hinge','sec'],
  thighstr: ['Front of thigh stretch',['leg'], 'legs','sec',1],
  calfstr: ['Calf stretch',['calf'], 'calf','sec',1],
  kneelift: ['Straight leg raise',['leg'], 'legs','reps',1],
  onefoot: ['One leg balance',['calf'], 'calf','sec',1],
  turns: ['Forearm turns',['forearm'], 'pull','reps',1],
  wriststr: ['Wrist stretch',['forearm'], 'pull','sec',1]
};
// the joints each exercise loads, the main one first
const LOADS = {
  'elbow wrist': 'pushup dip bench curl kbpress pullup prone djab jabcross hooks upper', 'elbow': 'row lat turns', 'wrist': 'birddog plank scap wriststr', 'wrist elbow': 'handstand',
  'knee ankle': 'squat deepsquat lunge run teep rside fside inlow outlow body head spinback spinheel', 'ankle knee': 'skip', 'ankle': 'calfraise onefoot', 'knee': 'copen kneelift',
};
const JOINTS_OF = Object.fromEntries(Object.entries(LOADS).flatMap(([joints, ids]) => ids.split(' ').map((id) => [id, joints.split(' ')])));

export const EX_GROUPS = [
  ['Strength', 'squat deepsquat lunge pushup pullup dip curl bench row lat revfly bridge legraise sideraise situp crunch calfraise blade kbpress prone'],
  ['Cardio', 'run skip'],
  ['Fight', 'djab jabcross hooks upper teep rside fside inlow outlow body head spinback spinheel'],
  ['Physio and stretches', 'birddog copen hipext benthip backarm upback plank scap handstand waist crossarm crossback lbstretch neck thighstr calfstr kneelift onefoot turns wriststr'],
].map(([name, ids]) => ({ name, ids: ids.split(' ') }));

// Physio never asks for more physio. The gentle ones do not load a part either, so doing them never turns it red.
const PHYSIO_IDS = EX_GROUPS[3].ids, GENTLE = 'backarm upback waist crossarm crossback lbstretch thighstr calfstr kneelift onefoot turns wriststr'.split(' ');
export const EX = Object.fromEntries(Object.entries(RAW_EX).map(([id, [name, parts, move, unit, sided]]) =>
  [id, { id, name, parts, joints: JOINTS_OF[id] || [], move, unit: unit || 'reps', sided: !!sided, physio: PHYSIO_IDS.includes(id), gentle: GENTLE.includes(id) }]));

// COUNTERBALANCE: work this part, and you owe it this physio move (amount, on each side when the move has sides)
export const PHYSIO = {
  neck: ['upback', 20], shoulder: ['crossarm', 40], chest: ['upback', 20], arm: ['crossback', 40], forearm: ['wriststr', 30],
  core: ['backarm', 10], back: ['crossarm', 40], lowback: ['lbstretch', 30], glute: ['lbstretch', 30], leg: ['thighstr', 30], calf: ['calfstr', 30],
  elbow: ['turns', 10], wrist: ['wriststr', 30], knee: ['kneelift', 10], ankle: ['onefoot', 30],
};
export const HOW = {
  upback: 'Lie on your front, arms by your sides. Squeeze your shoulder blades back and down.',
  crossarm: 'Bring one arm across your chest. Hold it there with your other hand.',
  crossback: 'Take one arm behind your back. Hold its wrist and ease it across.',
  backarm: 'Lie on your front, chest and arms just off the floor. Swap which arm reaches forward.',
  lbstretch: 'Lie on your back. Pull your knees to your chest and let your lower back round.',
  thighstr: 'Stand and hold on to something. Pull your heel towards your bottom.',
  calfstr: 'Hands on a wall, one leg back. Keep that heel down and lean in.',
  kneelift: 'Lie on your back, one knee bent. Lift the straight leg, then lower it slowly.',
  onefoot: 'Stand tall on one leg, near a wall in case you wobble.',
  turns: 'Elbow bent at your side. Turn your palm up, then down, slowly.',
  wriststr: 'Arm out, palm down. Use your other hand to bend the wrist down gently.',
};

// after this kind of movement, these exercises even out the strength
export const PAIR = {
  push: [['revfly','Opens the shoulders that pushing closes'],['row','Pulls to match the push']],
  pull: [['scap','Pushes to match the pull'],['plank','Holds the shoulders steady']],
  legs: [['hipext','Works the back of the hips'],['bridge','Wakes up the glutes']],
  kick: [['copen','Works the inner thigh that kicks lean on'],['birddog','Steadies the hips and back']],
  punch: [['revfly','Opens the shoulders after punching'],['upback','Straightens the upper back']],
  core: [['backarm','Works the back side of the core'],['birddog','Front and back together']],
  hinge: [['legraise','Works the front of the core'],['plank','Holds it all steady']],
  calf: [['deepsquat','Moves the ankle the other way'],['bridge','Shares the load with the hips']],
  neck: [['scap','Supports the neck from below'],['upback','Straightens the upper back']],
};

// id, name, kind, [exercise, sets, amount, side]
const RAW_WORKOUTS = [
  ['strong','Get Strong','Strength',[['pullup',1,30],['dip',1,30],['squat',1,30],['lunge',1,30]]],
  ['cali','Corrective and calisthenic','Strength',[['pushup',1,15],['revfly',1,15],['bridge',1,5],['legraise',1,5],['pullup',1,10]]],
  ['coredb','Core dumbbells, no pull ups','Strength',[['legraise',1,5],['situp',1,10],['pushup',1,10],['curl',1,10],['revfly',1,10],['row',1,10]]],
  ['link','Corrective and link strength','Strength',[['bridge',1,5],['curl',1,15],['lunge',1,5],['blade',1,10],['calfraise',1,10],['dip',1,10],['sideraise',1,5]]],
  ['pull100','Pull ups 100','Strength',[['pullup',10,10]]],
  ['compound','Compound with pull ups','Strength',[['situp',1,10],['pushup',1,10],['squat',1,10],['legraise',1,10],['pullup',1,10]]],
  ['kettle','Power kettlebell and corrective','Strength',[['sideraise',1,5],['crunch',1,10],['kbpress',1,10],['squat',1,10],['row',1,15]]],
  ['five','5 sets of resistance','Strength',[['curl',5,7],['bench',5,20],['scap',5,10],['lunge',5,10],['squat',5,10]]],
  ['morning','Morning run and weights','Cardio',[['run',1,1000],['lat',3,15],['prone',3,10],['curl',3,12],['deepsquat',3,4],['lunge',3,4]]],
  ['road','Road work','Cardio',[['run',1,1000],['pushup',1,10]]],
  ['hands','Fight moves: hands','Fight',[['skip',1,300],['djab',1,20],['jabcross',1,20],['hooks',1,20],['upper',1,20]]],
  ['kicks','Fight moves: kicks','Fight',[['teep',1,20],['rside',1,20,'R'],['fside',1,20,'L'],['inlow',1,20,'L'],['outlow',1,20,'R'],['body',1,20,'R'],['head',1,20,'R'],['spinback',1,20,'R'],['spinheel',1,20,'R']]],
  ['physio','Physio','Physio',[['birddog',3,30],['copen',2,30],['hipext',1,10],['benthip',1,10],['backarm',1,10],['plank',1,30],['scap',1,10],['handstand',1,10]]],
  ['stretch','Stretching routine','Physio',[['waist',1,20],['crossarm',1,40],['crossback',1,40],['neck',1,10],['lbstretch',1,40],['plank',1,30]]]
];
export const WORKOUTS = RAW_WORKOUTS.map(([id, name, kind, ex]) => ({
  id, name, kind,
  ex: ex.map(([x, sets, n, side]) => ({ x, sets, n, side: side || 'B' })),
  parts: [...new Set(ex.flatMap(([x]) => EX[x].parts))],
  joints: JOINTS.map((j) => j.id).filter((j) => ex.some(([x]) => EX[x].joints.includes(j))),
}));
export const WORKOUT = Object.fromEntries(WORKOUTS.map((w) => [w.id, w]));

// days run Monday to Sunday, '' is rest
export const STARTER_PROGRAMS = [
  { id:'balance',name:'Strength and balance',note:'Three strength days, one easy day and a run.',days:['strong','stretch','cali','','compound','road','']},
  { id:'fight',name:'Fight week',note:'Hands and kicks split so shoulders and hips both recover.',days:['hands','kicks','physio','road','hands','compound','stretch']},
  { id:'pull',name:'Pull up builder',note:'Pull ups 100 twice, with corrective work between.',days:['pull100','physio','link','','pull100','stretch','']}];
