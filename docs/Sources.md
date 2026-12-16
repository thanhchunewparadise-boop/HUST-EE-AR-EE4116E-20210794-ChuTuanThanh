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

The future 24 kV earth-fault study must identify the actual grounding path for the delta winding. See Schneider Electric on [transformer vector groups](https://www.se.com/ng/en/faqs/FA338393/) and [delta secondary neutral availability](https://www.se.com/us/en/faqs/FA123842/).

## Artwork and fonts

The schematic equipment was built in Blender from the included Python source and uses illustrative dimensions. No vendor drawings, third-party screenshots or proprietary curve data are embedded. The local Inter and DM Mono fonts are distributed under the SIL Open Font License. The full font licenses are in [app/static/fonts](../app/static/fonts/) and within the offline HTML.
