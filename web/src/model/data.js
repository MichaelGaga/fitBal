// MODEL: the exercises, workouts and programs FitBal knows about.

// id, name, true when the left and right side are tracked apart
export const PARTS = [
  ['neck', 'Neck'], ['shoulder', 'Shoulders', true], ['chest', 'Chest'], ['bicep', 'Biceps', true], ['tricep', 'Triceps', true], ['forearm', 'Forearms', true],
  ['core', 'Core'], ['traps', 'Traps'], ['lats', 'Lats'], ['lowback', 'Lower back'], ['hip', 'Hips', true], ['glute', 'Glutes', true], ['thigh', 'Thighs', true], ['ham', 'Hamstrings', true], ['shin', 'Shins', true], ['calf', 'Calves', true],
].map(([id, name, sided]) => ({ id, name, sided: !!sided }));
// Joints get their own colours and stats. Shoulders, hips and neck are in the list above.
export const JOINTS = [['elbow', 'Elbows'], ['wrist', 'Wrists'], ['knee', 'Knees'], ['ankle', 'Ankles']].map(([id, name]) => ({ id, name, sided: true, joint: true }));
export const BODY = [...PARTS, ...JOINTS];
export const PART = Object.fromEntries(BODY.map((p) => [p.id, p]));
export const UPPER = ['neck', 'shoulder', 'chest', 'bicep', 'tricep', 'forearm', 'traps', 'lats'];
export const LOWER = ['hip', 'glute', 'thigh', 'ham', 'shin', 'calf'];

// name, parts it works, kind of movement, unit (reps unless said), 1 when done one side at a time
const RAW_EX = {
  pushup: ['Push ups',['chest','shoulder','tricep'], 'push'],
  pullup: ['Pull ups',['lats','bicep','forearm'], 'pull'],
  dip: ['Dips',['chest','tricep','shoulder'], 'push'],
  squat: ['Squats',['thigh','glute'], 'legs'],
  deepsquat: ['Deep squats',['thigh','glute'], 'legs'],
  lunge: ['Lunges',['thigh','ham','glute'], 'legs','reps',1],
  curl: ['Bicep curls',['bicep','forearm'], 'pull'],
  bench: ['Bench press',['chest','shoulder','tricep'], 'push'],
  row: ['Rows',['lats','traps','bicep'], 'pull'],
  lat: ['Lat pulldown',['lats','bicep'], 'pull'],
  revfly: ['Reverse fly',['shoulder','traps'], 'pull'],
  bridge: ['Bridge',['glute','ham','lowback'], 'hinge'],
  legraise: ['Leg raises',['core','hip'], 'core'],
  sideraise: ['Sideways leg raise',['glute'], 'hinge','reps',1],
  situp: ['Sit ups',['core','hip'], 'core'],
  crunch: ['Crunch',['core'], 'core'],
  calfraise: ['Calf raises',['calf'], 'calf','reps',1],
  toeraise: ['Toe raises',['shin'], 'calf'],
  blade: ['Shoulder blade raises',['traps','shoulder'], 'pull'],
  kbpress: ['Kettlebell press',['shoulder','tricep'], 'push','reps',1],
  prone: ['Prone trunk push ups',['lowback','chest'], 'hinge'],
  run: ['Run',['thigh','ham','calf'], 'legs','m'],
  skip: ['Skip rope',['calf'], 'calf','skips'],
  djab: ['Double jab',['shoulder','tricep'], 'punch'],
  jabcross: ['Jab cross',['shoulder','tricep'], 'punch'],
  hooks: ['Hooks',['shoulder','bicep'], 'punch'],
  upper: ['Uppercuts',['shoulder','bicep'], 'punch'],
  teep: ['Teep',['thigh','hip','core'], 'kick','reps',1],
  rside: ['Rear sidekick',['thigh','hip','glute'], 'kick','reps',1],
  fside: ['Front sidekick',['thigh','hip','glute'], 'kick','reps',1],
  inlow: ['Inside low kick',['thigh','hip'], 'kick','reps',1],
  outlow: ['Outside low kick',['thigh','hip'], 'kick','reps',1],
  body: ['Body kick',['thigh','hip','core'], 'kick','reps',1],
  head: ['Head kick',['thigh','hip','core'], 'kick','reps',1],
  spinback: ['Spinning back kick',['glute','ham'], 'kick','reps',1],
  spinheel: ['Spinning heel kick',['ham','glute','core'], 'kick','reps',1],
  birddog: ['Bird dog plank',['core','lowback'], 'core','sec',1],
  copen: ['Copenhagen plank',['thigh','hip','core'], 'core','sec',1],
  hipext: ['Hip extension',['glute','ham','lowback'], 'hinge','reps',1],
  benthip: ['Bent hip extension',['glute'], 'hinge','reps',1],
  backarm: ['Back extension and arm rotations',['lowback','traps'], 'hinge'],
  upback: ['Upper back extension',['traps'], 'hinge'],
  plank: ['Plank with straight arms',['core','shoulder'], 'core','sec'],
  scap: ['Scapular push up',['shoulder','traps'], 'push'],
  handstand: ['Handstand',['shoulder','tricep'], 'push','sec'],
  waist: ['Hands to waist circles',['lowback'], 'hinge'],
  crossarm: ['Cross arm hold',['shoulder'], 'pull','sec',1],
  crossback: ['Cross arm behind hold',['shoulder','bicep'], 'pull','sec',1],
  neck: ['Neck up and down',['neck'], 'neck'],
  lbstretch: ['Lower back stretch',['lowback','glute'], 'hinge','sec'],
  neckside: ['Leaning neck',['traps','neck'], 'neck','sec',1],
  latstr: ['Lat stretch',['lats'], 'pull','sec'],
  hipstr: ['Hip stretch',['hip'], 'legs','sec',1],
  shinstr: ['Shin stretch',['shin'], 'calf','sec',1],
  tristr: ['Triceps stretch',['tricep'], 'push','sec',1],
  thighstr: ['Front of thigh stretch',['thigh'], 'legs','sec',1],
  hamstr: ['Hamstring stretch',['ham'], 'hinge','sec',1],
  calfstr: ['Calf stretch',['calf'], 'calf','sec',1],
  kneelift: ['Straight leg raise',['thigh'], 'legs','reps',1],
  onefoot: ['One leg balance',['calf'], 'calf','sec',1],
  turns: ['Forearm turns',['forearm'], 'pull','reps',1],
  wriststr: ['Wrist stretch',['forearm'], 'pull','sec',1]
};
// the joints each exercise loads, the main one first
const LOADS = {
  'elbow wrist': 'pushup dip bench curl kbpress pullup prone djab jabcross hooks upper', 'elbow': 'row lat turns', 'wrist': 'birddog plank scap wriststr', 'wrist elbow': 'handstand',
  'knee ankle': 'squat deepsquat lunge run teep rside fside inlow outlow body head spinback spinheel', 'ankle knee': 'skip', 'ankle': 'calfraise toeraise onefoot', 'knee': 'copen kneelift',
};
const JOINTS_OF = Object.fromEntries(Object.entries(LOADS).flatMap(([joints, ids]) => ids.split(' ').map((id) => [id, joints.split(' ')])));

export const EX_GROUPS = [
  ['Strength', 'squat deepsquat lunge pushup pullup dip curl bench row lat revfly bridge legraise sideraise situp crunch calfraise toeraise blade kbpress prone'],
  ['Cardio', 'run skip'],
  ['Fight', 'djab jabcross hooks upper teep rside fside inlow outlow body head spinback spinheel'],
  ['Physio and stretches', 'birddog copen hipext benthip backarm upback plank scap handstand waist crossarm crossback lbstretch neck neckside latstr tristr hipstr thighstr hamstr shinstr calfstr kneelift onefoot turns wriststr'],
].map(([name, ids]) => ({ name, ids: ids.split(' ') }));

// Physio never asks for more physio. The gentle ones do not load a part either, so doing them never turns it red.
const PHYSIO_IDS = EX_GROUPS[3].ids, GENTLE = 'backarm upback waist crossarm crossback lbstretch neckside latstr tristr hipstr thighstr hamstr shinstr calfstr kneelift onefoot turns wriststr'.split(' ');
export const EX = Object.fromEntries(Object.entries(RAW_EX).map(([id, [name, parts, move, unit, sided]]) =>
  [id, { id, name, parts, joints: JOINTS_OF[id] || [], move, unit: unit || 'reps', sided: !!sided, physio: PHYSIO_IDS.includes(id), gentle: GENTLE.includes(id) }]));

// COUNTERBALANCE: work this part, and you owe it this physio move (amount, on each side when the move has sides)
export const PHYSIO = {
  neck: ['neckside', 30], shoulder: ['crossarm', 40], chest: ['upback', 20], bicep: ['crossback', 40], tricep: ['tristr', 30], forearm: ['wriststr', 30],
  core: ['backarm', 10], traps: ['neckside', 30], lats: ['latstr', 30], lowback: ['lbstretch', 30], hip: ['hipstr', 30], glute: ['lbstretch', 30], thigh: ['thighstr', 30], ham: ['hamstr', 30], shin: ['shinstr', 30], calf: ['calfstr', 30],
  elbow: ['turns', 10], wrist: ['wriststr', 30], knee: ['kneelift', 10], ankle: ['onefoot', 30],
};
// how to do each exercise, one sentence for each step
export const HOW = {
  pushup: 'Hands under your shoulders, body in one straight line. Lower your chest almost to the floor. Push back up.',
  pullup: 'Hang from the bar with your arms straight. Pull until your chin is over the bar. Lower yourself slowly.',
  dip: 'Hold yourself up on two bars, arms straight. Bend your elbows until your upper arms are level. Push back up.',
  squat: 'Feet as wide as your shoulders. Sit back and down, heels on the floor and knees over your toes. Stand back up.',
  deepsquat: 'Feet as wide as your shoulders. Sit down as low as you can with your heels on the floor and your back straight. Stand back up.',
  lunge: 'Take a long step forward. Lower until your back knee is just above the floor. Push back to standing. The side you pick is the front leg.',
  curl: 'Hold the weights by your sides, palms forward. Bend your elbows and bring the weights up without swinging. Lower slowly.',
  bench: 'Lie on the bench, feet flat on the floor. Lower the bar to the middle of your chest. Press it up until your arms are straight. Have someone stand by when it is heavy.',
  row: 'Lean forward from your hips with a flat back. Pull the weights to your ribs and squeeze your shoulder blades. Lower slowly.',
  lat: 'Sit and hold the bar wider than your shoulders. Pull it down to the top of your chest. Let it back up slowly.',
  revfly: 'Lean forward with a flat back, arms hanging down. Lift both arms out to the sides, elbows almost straight. Lower slowly.',
  bridge: 'Lie on your back, knees bent and feet flat. Squeeze your glutes and lift your hips until your body is straight. Lower slowly.',
  legraise: 'Lie on your back, legs straight. Lift both legs until they point up. Lower them slowly and keep your lower back on the floor.',
  sideraise: 'Lie on your side, legs straight. Lift the top leg without rolling back. Lower slowly.',
  situp: 'Lie on your back, knees bent and feet flat. Curl up until you are sitting. Lower slowly.',
  crunch: 'Lie on your back, knees bent, chin tucked in. Curl your shoulders off the floor and reach for your feet. Lower slowly.',
  calfraise: 'Stand on one foot and hold on to something. Rise onto your toes as high as you can. Lower slowly.',
  toeraise: 'Lean your back on a wall, feet one step out. Lift your toes and the front of your feet, heels down. Lower slowly.',
  blade: 'Stand tall, arms by your sides. Lift both shoulder blades towards your ears and hold for a second. Lower slowly.',
  kbpress: 'Hold the kettlebell at your shoulder, stomach tight. Press it straight up until your arm is straight. Lower it slowly to your shoulder.',
  prone: 'Lie on your front, hands under your shoulders. Push your chest up and let your hips stay on the floor. Lower slowly.',
  run: 'Start easy for the first few minutes. Stay tall and take short, quick steps. Slow down at the end, do not just stop.',
  skip: 'Elbows close to your sides. Turn the rope with your wrists. Make small jumps on the balls of your feet.',
  djab: 'Stand in your guard. Throw your front hand straight out twice, fast. Bring it back to your chin each time. Both jabs count as one.',
  jabcross: 'Stand in your guard. Jab with your front hand. Then punch straight with your back hand and turn your back hip and foot. Both hands back to your chin.',
  hooks: 'Stand in your guard. Bend your elbow and swing it level with your fist. Turn your hips and front foot with the punch. Swap hands each time.',
  upper: 'Stand in your guard and bend your knees a little. Drive your fist up from your legs, palm facing you. Swap hands each time.',
  teep: 'Lift your knee up in front of you. Push your hip forward and hit with the ball of your foot. Pull the leg back.',
  rside: 'Turn your body side on. Lift your back leg, knee bent. Push your heel straight out to the side. Pull it back before you put it down.',
  fside: 'Stand side on. Lift your front leg, knee bent. Push your heel straight out to the side. Pull it back before you put it down.',
  inlow: 'Step out a little with your other foot. Swing your shin low into the inside of the thigh. Keep your hands up.',
  outlow: 'Step out a little with your other foot. Turn your hip over and swing your shin low into the outside of the thigh. Keep your hands up.',
  body: 'Step out and rise onto the ball of your standing foot. Turn your hip over and swing your shin into the ribs. Keep your hands up.',
  head: 'Same as the body kick, only higher. Rise onto the ball of your standing foot and turn your hip right over. Only go as high as you can without losing balance.',
  spinback: 'Turn your back to the target and look over your shoulder. Lift your knee. Push your heel straight back into the target. Start slowly.',
  spinheel: 'Turn your back to the target and look over your shoulder. Swing your leg round, almost straight, and hit with your heel. Start slowly and low.',
  birddog: 'Start in a plank with straight arms. Reach one arm forward and lift the opposite leg. Hold still, hips level. The side you pick is the arm.',
  copen: 'Lie on your side, elbow under your shoulder. Rest your top foot on a bench or chair. Lift your hips and hold your body straight. The side you pick is the top leg.',
  hipext: 'Lie on your front, forehead on your hands. Stretch one leg long and lift it off the floor. Lower slowly.',
  benthip: 'Lie on your front, a towel under your hips, one knee bent. Push that heel towards the ceiling with your glutes. Lower slowly and keep your lower back still.',
  plank: 'Hands under your shoulders, arms and legs straight. Push the floor away and make one straight line from head to heels. Hold and keep breathing.',
  scap: 'Start in a plank with straight arms. Let your chest sink between your shoulder blades, elbows straight. Push the floor away until your upper back is slightly round.',
  handstand: 'Hands on the floor, as wide as your shoulders, close to a wall. Kick up until your heels rest on the wall. Push tall through your shoulders and hold. Come down one leg at a time.',
  waist: 'Stand with your hands on your waist. Make slow, wide circles with your hips. Do half one way and half the other.',
  neck: 'Sit or stand tall. Look down slowly, then look up slowly. Keep it gentle.',
  upback: 'Lie on your front, arms by your sides, chin tucked in. Squeeze your shoulder blades back and down. Let go slowly.',
  crossarm: 'Bring one arm across your chest. Hold it there with your other hand. Keep that shoulder down.',
  crossback: 'Take one arm behind your back. Hold its wrist with your other hand. Ease it across until you feel a stretch.',
  backarm: 'Lie on your front, one arm forward and one by your side. Lift your chest and arms just off the floor. Swap your arms over slowly and keep them straight.',
  lbstretch: 'Lie on your back, knees bent. Pull your knees to your chest and let your lower back round. Hold and keep breathing.',
  neckside: 'Sit or stand tall. Lean your ear towards one shoulder and keep the other shoulder down. Hold and keep breathing.',
  latstr: 'Kneel and reach your hands far forward on the floor. Sit your hips back and let your chest sink. Hold and keep breathing.',
  hipstr: 'Kneel on one knee, the other foot in front. Squeeze your glutes and ease your hips forward. Keep your back tall. The side you pick is the knee on the floor.',
  shinstr: 'Stand and hold on to something. Put one foot behind you, the top of your toes on the floor. Press down gently until the front of your shin stretches.',
  tristr: 'Lift one arm and let that hand drop behind your head. Ease the elbow back with your other hand. Hold and keep breathing.',
  thighstr: 'Stand and hold on to something. Pull one heel towards your bottom. Keep your knees together and stand tall.',
  hamstr: 'Rest one heel on a low step, knee straight. Lean forward from your hips and keep your back flat. Hold when you feel it behind your thigh.',
  calfstr: 'Put your hands on a wall, one leg back. Keep the back heel down and that knee straight. Lean in until you feel the stretch.',
  kneelift: 'Lie on your back, one knee bent. Lift the straight leg as high as the bent knee. Lower it slowly.',
  onefoot: 'Stand tall on one leg, near a wall in case you wobble. Keep your knee soft. Look at one spot.',
  turns: 'Bend your elbow and keep it at your side. Turn your palm up slowly. Turn it down slowly.',
  wriststr: 'Hold one arm out, palm down. Use your other hand to bend the wrist down gently. Hold, then bend it up and hold again.',
};

// after this kind of movement, these exercises even out the strength
export const PAIR = {
  push: [['revfly','Opens the shoulders that pushing closes'],['row','Pulls to match the push']],
  pull: [['scap','Pushes to match the pull'],['plank','Holds the shoulders steady']],
  legs: [['hipext','Works the back of the hips'],['bridge','Wakes up the glutes and hamstrings']],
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
