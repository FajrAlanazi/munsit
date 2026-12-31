# © 2026 Fajr Atif Alanazi (فجر عاطف العنزي). All rights reserved. جميع الحقوق محفوظة.
# Munsit (مُنصت). Copying, reuse or redistribution needs written permission. See LICENSE.
"""Munsit sensor node, parametric CAD in millimetres (CadQuery). Exports STEP for AutoCAD / SolidWorks and GLB for the web."""
import cadquery as cq
C=lambda r,g,b,a=1:cq.Color(r,g,b,a)
W,D_,H,T=118,88,40,3
A=cq.Assembly(name="munsit_sensor")
def add(o,n,z=0,x=0,y=0,c=C(.6,.6,.6)):A.add(o,name=n,loc=cq.Location(cq.Vector(x,y,z)),color=c)
base=cq.Workplane().box(160,112,8,centered=(True,True,False)).edges("|Z").fillet(8).faces(">Z").workplane().rect(138,90,forConstruction=True).vertices().hole(11).edges(">Z").chamfer(.8)
add(base,"base_plate",0,c=C(.42,.43,.45))
def bolt(d,h,af,head):
    return cq.Workplane().polygon(6,af*1.1547).extrude(head).edges(">Z").chamfer(head*.12).union(cq.Workplane().circle(d/2).extrude(-h)).union(cq.Workplane().circle(af*.62).circle(d/2).extrude(-1.2).translate((0,0,0)))
for i,(x,y) in enumerate([(-69,-45),(69,-45),(-69,45),(69,45)]):add(bolt(10,14,17,6.4),f"bolt_m10_{i}",9.2,x,y,C(.55,.55,.56))
body=cq.Workplane().box(W,D_,H,centered=(True,True,False)).edges("|Z").fillet(9).faces(">Z").shell(-T).union(cq.Workplane().rect(W-20,D_-20,forConstruction=True).vertices().circle(4.6).extrude(H-.5)).faces(">Z").workplane(origin=(0,0,H)).rect(W-20,D_-20,forConstruction=True).vertices().hole(3.3,12)
for y in range(-30,31,10):body=body.union(cq.Workplane().box(2.4,3,H-10,centered=(True,True,False)).translate((-W/2-1,y,4)))
body=body.cut(cq.Workplane("YZ").circle(6.5).extrude(20).translate((W/2-10,22,H/2+4)))
add(body,"enclosure",8,c=C(.72,.74,.76))
add(cq.Workplane().rect(W-1.5,D_-1.5).extrude(1.6).edges("|Z").fillet(8).cut(cq.Workplane().rect(W-8,D_-8).extrude(1.6).edges("|Z").fillet(6)),"gasket",48,c=C(.05,.05,.06))
lid=cq.Workplane().box(W,D_,5,centered=(True,True,False)).edges("|Z").fillet(9).edges(">Z").fillet(1.6).faces(">Z").workplane().rect(W-20,D_-20,forConstruction=True).vertices().cboreHole(3.6,7,3).cut(cq.Workplane().rect(74,40).extrude(.8).translate((0,0,4.2)))
add(lid,"lid",49.6,c=C(.055,.13,.31))
for i,(x,y) in enumerate([(-49,-34),(49,-34),(-49,34),(49,34)]):add(cq.Workplane().circle(3.2).extrude(2.6).faces(">Z").workplane().polygon(6,3).cutBlind(-1.6).union(cq.Workplane().circle(1.6).extrude(-9)),f"screw_{i}",51.8,x,y,C(.75,.75,.76))
# harvester: clamped piezo bimorph with tip mass, sits on the enclosure floor
add(cq.Workplane().box(14,24,9,centered=(True,True,False)).faces(">Z").workplane().rect(0,14,forConstruction=True).vertices().hole(3),"harvester_clamp",11,-44,-18,C(.5,.51,.53))
add(cq.Workplane().box(62,20,.35,centered=(False,True,False)),"harvester_shim",20,-50,-18,C(.80,.66,.32))
add(cq.Workplane().box(40,18,.5,centered=(False,True,False)).union(cq.Workplane().box(40,18,.5,centered=(False,True,False)).translate((0,0,-.85))),"harvester_piezo",20.35,-37,-18,C(.86,.84,.78))
add(cq.Workplane().box(11,20,7,centered=True).edges("|Z").fillet(1),"harvester_mass",20.2,6,-18,C(.35,.36,.38))
# contact microphone: piezo disc pressed on the base
add(cq.Workplane().circle(13.5).extrude(.4),"mic_brass",11,28,-18,C(.82,.64,.25));add(cq.Workplane().circle(9.5).extrude(.35),"mic_ceramic",11.4,28,-18,C(.9,.89,.85));add(cq.Workplane().circle(1.3).extrude(.9),"mic_solder",11.7,28,-18,C(.8,.8,.82))
# board
Z=28
pcb=cq.Workplane().box(96,50,1.6,centered=(True,True,False)).edges("|Z").fillet(3).faces(">Z").workplane().rect(88,42,forConstruction=True).vertices().hole(3.2);add(pcb,"pcb",Z,0,12,C(.03,.23,.16))
for i,(x,y) in enumerate([(-44,-9),(44,-9),(-44,33),(44,33)]):add(cq.Workplane().polygon(6,6).extrude(Z-11),f"standoff_{i}",11,x,y,C(.78,.66,.35))
z=Z+1.6
def chip(l,w,h,n,x,y,pins=8,c=C(.07,.07,.08)):
    o=cq.Workplane().box(l,w,h,centered=(True,True,False)).edges(">Z").chamfer(.15);add(o,n,z+.1,x,y,c);p=cq.Workplane()
    pts=[(-l/2+l*(i+.5)/pins,s*w/2) for i in range(pins) for s in(-1,1)]+[(s*l/2,-w/2+w*(i+.5)/pins) for i in range(pins) for s in(-1,1)]
    add(cq.Workplane().pushPoints(pts).box(.42,.42,.3),n+"_pins",z+.15,x,y,C(.82,.82,.84))
chip(10,10,1.2,"mcu",4,16,12);chip(5,5,.9,"pmic",-20,2,6);chip(5,4,1.1,"amp",24,-2,4);chip(6,5,1.2,"flash",18,24,4)
radio=cq.Workplane().box(20,17,.9,centered=(True,True,False)).union(cq.Workplane().box(15.5,14,2.6,centered=(True,True,False)).translate((-1.4,0,.9)).edges("|Z").fillet(.8).edges(">Z").fillet(.4));add(radio,"radio",z,33,20,C(.80,.81,.83))
for i,y in enumerate((11,27)):
    add(cq.Workplane("YZ").circle(7.4).extrude(26).edges().fillet(.8),f"supercap_{i}",z+7.6,-42,y,C(.10,.17,.42));add(cq.Workplane("YZ").circle(6.6).extrude(.3),f"supercap_top_{i}",z+7.6,-16,y,C(.78,.79,.8))
add(cq.Workplane().box(6,6,3.2,centered=(True,True,False)).edges("|Z").fillet(1),"inductor",z,-11,1,C(.22,.22,.24))
import random;random.seed(4);P=[(-28,-3),(-28,1),(-24,8),(-14,8),(-6,8),(-6,24),(-2,26),(3,26),(8,26),(12,10),(12,6),(12,2),(17,4),(17,-6),(24,5),(30,-2),(30,3),(30,7),(20,12),(20,16)]
add(cq.Workplane().pushPoints(P).box(1,1.0,.8),"passives",z+.4,0,0,C(.66,.56,.42));add(cq.Workplane().pushPoints([(x+s*.72,y) for x,y in P for s in(-1,1)]).box(.46,1.04,.84),"passive_ends",z+.4,0,0,C(.84,.84,.86))
add(cq.Workplane().box(2,1.4,1,centered=(True,True,False)),"led",z,0,30,C(.2,.95,.45))
# antenna
add(cq.Workplane("YZ").circle(6).extrude(12).faces(">X").workplane().polygon(6,11).extrude(4),"sma",36,W/2-6,22,C(.83,.68,.3))
add(cq.Workplane("YZ").circle(5.2).workplane(offset=14).circle(4.8).loft().union(cq.Workplane("YZ").circle(4.8).workplane(offset=72).circle(3.6).loft().translate((14,0,0))).edges(">X").fillet(2),"antenna",36,W/2+10,22,C(.06,.06,.07))
A.export("munsit_sensor.step");A.export("../site/models/sensor.glb",tolerance=.05,angularTolerance=.25)
print(len(A.children),"parts")
