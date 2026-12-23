"use strict";
// Local SVG line icons keep the UI independent of external font or script servers.
const byId = id => document.getElementById(id);
const many = query => [...document.querySelectorAll(query)];
const icons = {
 upload:'M12 16V3M6 9l6-6 6 6M3 15v5h18v-5',
 download:'M12 3v13M6 10l6 6 6-6M3 15v5h18v-5',
 trash:'M4 6h16M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7M14 10v7',
 edit:'m4 16 12-12 4 4L8 20H4zM14 6l4 4M14 20h7', 
 book:'M12 6C9 4 6 3 2 4v15q5-1 10 2 5-3 10-2V4q-5-1-10 2v15',
 tower:'M5 22 12 2l7 20M3 9h18M6 5h12M2 14h20M8 14l9 6M16 14l-9 6M4 9v2M20 9v2',
 branch:'M5 8v8M8 5h4q2 0 2 2v8q0 2 2 2M14 10q0-2 2-2h1M2 2h6v6H2ZM2 16h6v6H2ZM17 5h5v5h-5ZM17 15h5v5h-5Z',
 shield:'M12 2q4 3 9 3v6q0 7-9 11-9-4-9-11V5q5 0 9-3zM13 7l-4 6h5l-2 4',
 sliders:'M3 6h10m4 0h4M3 12h3m4 0h11M3 18h9m4 0h5M13 4v4h4V4zM6 10v4h4v-4zM12 16v4h4v-4z',
 chart:'M3 3v18h18M6 6c2 9 5 11 14 11M11 3c2 7 4 9 10 9',
 screen:'M4 4h16q2 0 2 2v10q0 2-2 2H4q-2 0-2-2V6q0-2 2-2zM8 22h8M12 18v4M5 11h3l2-4 3 8 2-4h4',
 quiz:'M9 5H6a2 2 0 0 0-2 2v13q0 2 2 2h12q2 0 2-2V7q0-2-2-2h-3M9 3h6v4H9zM8 14l3 3 5-6',
 library:'M4 4v16M8 4v16M12 4v16M16 4l5 15',
 cube:'m12 2 9 5v10l-9 5-9-5V7zM3 7l9 5 9-5M12 12v10',
 layers:'m12 2 10 5-10 5L2 7zM2 12l10 5 10-5M2 17l10 5 10-5',
 expand:'M9 3H3v6M15 3h6v6M3 15v6h6M21 15v6h-6',
 rotate:'M4 8a10 6 0 1 1-1 7M4 3v5h5',
 arrow:'M4 12h16M14 6l6 6-6 6',more:'M6 18 18 6M7 6h11v11',
 right:'M9 5l7 7-7 7',left:'M15 5l-7 7 7 7', down:'M5 9l7 7 7-7',
 x:'M6 6l12 12M18 6 6 18',check:'m4 12 5 5L20 6',plus:'M5 12h14M12 5v14',minus:'M5 12h14',
 wave:'M2 12h5l3-9 4 18 3-9h5', chip:'M5 5h14v14H5ZM9 9h6v6H9ZM9 2v3m6-3v3M2 9h3m-3 6h3m14-6h3m-3 6h3M9 19v3m6-3v3',
 bolt:'M14 2 4 14h7l-1 8 10-12h-7Z',open:'M1 14h4m3-2L18 5m1 9h4M9 14a2 2 0 1 1-4 0 2 2 0 0 1 4 0M19 14a2 2 0 1 1-4 0 2 2 0 0 1 4 0',
 play:'M6 4v16l13-8Z',pause:'M6 4h4v16H6zM14 4h4v16h-4z',reset:'M3 5v6h6M3 11a9 9 0 1 1 2 7',
 info:'M12 21a9 9 0 1 0 0-18 9 9 0 1 0 0 18M12 11v5m0-9v.5',
};
function icon(key){
 return `<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${icons[key]}"/></svg>`;
}
const tabs = [
 ['hardware','book','Theory'],
 ['source','tower','Source & substation'],
 ['feeder','branch','Feeder & loads'],
 ['relay','shield','Feeder relay',3,'Feeder protection relay',
 'CB-F01 protects the beginning of the feeder and backs up downstream devices.',
 [['Phase protection','50P and 51P elements with primary-current pickup.'],['Earth protection','50N and 51N elements with residual-current pickup.'],['Timing','Standard, very and extremely inverse IEC curves, plus definite time.']]],
 ['recloser','sliders','Auto recloser',3,'Auto recloser settings',
 'The planned settings interface follows the organization of the PowerLogic ADVC and WSOS5.',
 [['Protection group','Fast and slow curves for phase, earth and sensitive earth fault functions.'],['Sequence and interlocks','One to four trips, dead times, reclaim timer, AR initiation matrix and blocking.'],['Upload settings','Export settings_20210794.json and apply the same saved model to simulation.']]],
 ['coordination','chart','Coordination',3,'Time–current coordination',
 'This workspace will compare the selected equipment curves against calculated fault currents.',
 [['Time–current plot','Fuse minimum melt and total clear, fast and slow AR, and feeder protection.'],['Fault markers','Show the short-circuit current at each recloser and load transformer.'],['Selectivity','Compare the actual timing gaps with the study margins.']]],
 ['simulation','screen','Simulation',4,'Single-line diagram and simulation',
 'The final simulation will use the network model and uploaded device settings.',
 [['Single-line diagram','Select a fault location, 3P, 2P or 1P-G, temporary or permanent, and playback speed.'],['Control panels','Feeder relay and recloser indications with trip counters and timers.'],['Event log','Millisecond records of all three protection levels for the four demonstration cases.']]]
];
const chapters=[['hardware','Hardware'],['cycle','Reclosing cycle'],['logic','AR logic & blocking'],['grading','Protection coordination']];
const manual='https://productinfo.se.com/advc-operationsmanual/pkr39809_advc_operations-manual/English/BM_ADVC3%20Operations%20Manual_0000999204.xml/%24/TPC_ADVC3_OM_';
const references={
 network:['Network and fuse calculations',
  ['Schneider Electric · Electrical Installation Guide','Source, transformer and line impedances','https://www.electrical-installation.org/enwiki/3-phase_short-circuit_current_%28Isc%29_at_any_point_within_a_LV_installation'],
  ['SEL · Symmetrical components, part 1','Sequence networks and unsymmetrical faults','https://cdn.selinc.com/assets/Literature/Publications/White%20Papers/LWP0010-01_TutorialSymmetrical-Pt1_AR_20130422.pdf'],
  ['Schneider Electric · Grounding','System grounding and neutral impedances','https://productinfo.se.com/0100db2301_elecdistfunddesignguide/0100db2301-electrical-distribution-fundamentals-design-guide/English/0100DB2301%20Electrical%20Distribution%20Fundamentals%20Design%20Guide%20%28bookmap%29_DD00648155.xml/%24/SystemGrounding-A49F6611'],
  ['IEC TS 60871-3:2015 · Tables 1–2','K and T melting limits from ANSI C37.42-1989','https://webstore.iec.ch/en/publication/22774'],
  ['S&C Electric · Positrol','Product time-current data for K and T fuse links','https://www.sandc.com/en/products--services/products/positrol-fuse-links/']],

 equipment:['Equipment and arc interruption',
  ['Schneider Electric · N00-805','PMSet U-Series three-phase recloser catalogue','https://www.se.com/nl/en/download/document/N00-805/'],
  ['Schneider Electric · N00-809','U-Series switchgear and PowerLogic ADVC controller','https://www.se.com/in/en/download/document/N00-809/'],
  ['Siemens · HG 11.01, p. 6','Vacuum switching technology and arc quenching','https://support.industry.siemens.com/cs/attachments/109745538/HG11.01_EN_20190603.pdf#page=6']],
 cycle:['Reclosing cycle',
  ['PowerLogic ADVC · PKR39809','Automatic reclose sequence and reset timer',manual+'AutomaticRecloseSequenceCPT_0001012252'],
  ['PowerLogic ADVC · PKR39809','Trip settings in WSOS5',manual+'TripSettingsCPT_0001012291']],
 logic:['AR logic and blocking',
  ['PowerLogic ADVC · PKR39809','High current lockout',manual+'HighCurrentLockoutHCLCPT_0001030422'],
  ['PowerLogic ADVC · PKR39809','Work Tag / Hot Line Tag',manual+'WorkTag_HotLineTagCPT_0001003915']],
 grading:['Protection coordination',
  ['Eaton · TD132010EN, p. 2','Coordination of fuse links with oil circuit reclosers','https://www.eaton.com/content/dam/eaton/products/medium-voltage-power-distribution-control-systems/reclosers/oil-circuit-recloser-and-fuse-link-coordination-information-td132010en.pdf#page=2'],
  ['SEL · PowerSystemProtection, Table 1','IEC inverse-time overcurrent equations','https://cdn.selinc.com/assets/Literature/Miscellaneous/RTAC%20Library%20Extension%20Manuals/PowerSystemProtection.pdf?v=20181019-202244#page=9'],
  ['IEEE Transactions on Power Delivery · 2012','Recloser–fuse coordination with distributed generation','https://doi.org/10.1109/TPWRD.2011.2170224']]
};
const questions=[
 ['What normally ends the arc inside a vacuum interrupter?',['An automatic reclose','An AC current zero followed by dielectric recovery','The start of the reclaim timer'],1,'The mechanism separates the contacts. The metal-vapour arc goes out near current zero and the recovering gap must withstand the recovery voltage.'],
 ['With four trips to lockout, how many automatic closes are possible?',['Three','Four','Five'],0,'The last trip ends the sequence. Only the first three trips can be followed by an automatic close.'],
 ['A fault returns 10 s after the first reclose. Reclaim time is 30 s. Which trip comes next?',['Shot 1','No trip until 30 s','Shot 2'],2,'The healthy interval was too short for the counter to reset.'],
 ['What does an ADVC Hot Line Tag allow?',['Remote closing only','Automatic closing only','Protective tripping, with closing blocked'],2,'The tag prevents local, remote and automatic closing. Protective tripping remains available.'],
 ['Which fuse curve limits a fast fuse-saving operation?',['Minimum melting','Total clearing','The feeder relay curve'],0,'Fast clearing with the required allowance must precede melting. Slow protection is checked against total clearing.'],
 ['DG between the recloser and fuse contributes to a branch fault. Which current can increase without passing through the recloser?',['The current through CB-F01','The current through the branch fuse','Only the trip coil current'],1,'The extra branch current can shorten fuse melting time enough to remove the saving margin.']
];
