# Technical sources and attribution

The reference controller is Schneider Electric PowerLogic ADVC with WSOS5. The assignment uses a 24 kV feeder. The 27 kV marking on the drawing identifies the example equipment class. Product references inform the theory. The layout, equipment rendering, cutaway and diagrams were created for this project.

## Equipment and arc interruption

- Schneider Electric · N00-805 · [PMSet U-Series three-phase recloser catalogue](https://www.se.com/nl/en/download/document/N00-805/)
- Schneider Electric · N00-809 · [U-Series switchgear and PowerLogic ADVC controller](https://www.se.com/in/en/download/document/N00-809/)
- Siemens · HG 11.01, p. 6 · [Vacuum switching technology and arc quenching](https://support.industry.siemens.com/cs/attachments/109745538/HG11.01_EN_20190603.pdf#page=6)

## Reclosing cycle

- PowerLogic ADVC · PKR39809 · [Automatic reclose sequence and reset timer](https://productinfo.se.com/advc-operationsmanual/pkr39809_advc_operations-manual/English/BM_ADVC3%20Operations%20Manual_0000999204.xml/%24/TPC_ADVC3_OM_AutomaticRecloseSequenceCPT_0001012252)
- PowerLogic ADVC · PKR39809 · [Trip settings in WSOS5](https://productinfo.se.com/advc-operationsmanual/pkr39809_advc_operations-manual/English/BM_ADVC3%20Operations%20Manual_0000999204.xml/%24/TPC_ADVC3_OM_TripSettingsCPT_0001012291)

## AR logic and blocking

- PowerLogic ADVC · PKR39809 · [High current lockout](https://productinfo.se.com/advc-operationsmanual/pkr39809_advc_operations-manual/English/BM_ADVC3%20Operations%20Manual_0000999204.xml/%24/TPC_ADVC3_OM_HighCurrentLockoutHCLCPT_0001030422)
- PowerLogic ADVC · PKR39809 · [Work Tag / Hot Line Tag](https://productinfo.se.com/advc-operationsmanual/pkr39809_advc_operations-manual/English/BM_ADVC3%20Operations%20Manual_0000999204.xml/%24/TPC_ADVC3_OM_WorkTag_HotLineTagCPT_0001003915)

## Protection coordination

- Eaton · TD132010EN, p. 2 · [Coordination of fuse links with oil circuit reclosers](https://www.eaton.com/content/dam/eaton/products/medium-voltage-power-distribution-control-systems/reclosers/oil-circuit-recloser-and-fuse-link-coordination-information-td132010en.pdf#page=2)
- SEL · PowerSystemProtection, Table 1 · [IEC inverse-time overcurrent equations](https://cdn.selinc.com/assets/Literature/Miscellaneous/RTAC%20Library%20Extension%20Manuals/PowerSystemProtection.pdf?v=20181019-202244#page=9)
- IEEE Transactions on Power Delivery · 2012 · [Recloser–fuse coordination with distributed generation](https://doi.org/10.1109/TPWRD.2011.2170224)

## Boundaries of the examples

The Eaton guide discusses particular recloser and fuse-link combinations. Its factor of 1.35 for a two-fast sequence is an example of a coordination allowance. Use manufacturer-specific limits for a real combination. The 0.20 s criteria, IEC pickup settings, mechanical delays, DG magnitude, dead times, reclaim time and fuse equations in this lesson are selected for instruction. They are independent of a validated Schneider setting group.

The 24 kV YNd11 example uses a separate earthing transformer on the delta side. See Schneider Electric on [transformer vector groups](https://www.se.com/ng/en/faqs/FA338393/) and [delta secondary neutral availability](https://www.se.com/us/en/faqs/FA123842/).

## Network and fuse calculations

- Schneider Electric · Electrical Installation Guide · [Source, transformer and line impedances](https://www.electrical-installation.org/enwiki/3-phase_short-circuit_current_%28Isc%29_at_any_point_within_a_LV_installation)
- SEL · Symmetrical components, part 1 · [Sequence networks and unsymmetrical faults](https://cdn.selinc.com/assets/Literature/Publications/White%20Papers/LWP0010-01_TutorialSymmetrical-Pt1_AR_20130422.pdf)
- Schneider Electric · Grounding · [System grounding and neutral impedances](https://productinfo.se.com/0100db2301_elecdistfunddesignguide/0100db2301-electrical-distribution-fundamentals-design-guide/English/0100DB2301%20Electrical%20Distribution%20Fundamentals%20Design%20Guide%20%28bookmap%29_DD00648155.xml/%24/SystemGrounding-A49F6611)
- IEC TS 60871-3:2015 · Tables 1–2 · [K and T melting limits from ANSI C37.42-1989](https://webstore.iec.ch/en/publication/22774)
- S&C Electric · Positrol · [Product time-current data for K and T fuse links](https://www.sandc.com/en/products--services/products/positrol-fuse-links/)

The installation guide supports the impedance method for the external network, transformer and conductors. The model uses 24 kV and the explicit source X/R input. SEL provides the symmetrical-component basis. The five illustrative networks, impedance presets and format-test CSV are teaching inputs.

Tables 1 and 2 in IEC TS 60871-3:2015 reproduce ANSI C37.42-1989 K and T melting-current limits. The project uses the three reference times for links from 10 A to 100 A. Interpolation between those limits is a classroom approximation. For product data, the S&C page lists separate minimum melting and total clearing curves for K (165-6 and 165-6-2) and T (170-6 and 170-6-2). Supply the appropriate data for the selected product through the CSV importer.

## Artwork and fonts

The schematic equipment was built in Blender from the included Python source and uses illustrative dimensions. No vendor drawings, third-party screenshots or proprietary curve data are embedded. The local Inter and DM Mono fonts are distributed under the SIL Open Font License. The full font licenses are in [app/static/fonts](../app/static/fonts/) and within the offline HTML.
