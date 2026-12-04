// Anatomotive editorial: engineering explainers written for this site. They describe general
// principles only. Figures about specific cars are never stated here; related cars are linked
// so their cited figures can be read on their own pages.
import type { Car } from "./collection-types";

export interface Story {
  slug: string; title: string; dek: string; kicker: string; minutes: number;
  body: { h?: string; p: string }[];
  related: (c: Car) => boolean;
  anatomyFocus: string; // component to look for in the anatomy laboratory
}

export const STORIES: Story[] = [
  {
    slug: "how-a-turbocharger-works", kicker: "Engineering", minutes: 5,
    title: "Breathing fire: how a turbocharger turns waste heat into power",
    dek: "Roughly a third of the energy in petrol leaves an engine as hot exhaust. A turbocharger takes some of it back.",
    body: [
      { p: "An engine is an air pump with a fire inside. The amount of fuel it can burn, and so the power it can make, is limited by how much oxygen it can draw into each cylinder. A naturally aspirated engine relies on atmospheric pressure to push air in. A turbocharger forces more in." },
      { h: "Two wheels on one shaft", p: "The turbocharger is two small fans on a common shaft. On the exhaust side, hot gas leaving the cylinders spins the turbine wheel. On the intake side, the compressor wheel, turning at the same speed, draws in fresh air and pushes it towards the engine at above-atmospheric pressure. The shaft can spin at well over a hundred thousand revolutions per minute, so it runs in oil-fed bearings designed for that speed." },
      { h: "Why the air needs cooling", p: "Compressing air heats it, and hot air is less dense: it carries less oxygen per litre. An intercooler, a radiator for the charge air, sits between compressor and engine to bring the temperature back down. Cooler charge also makes knock less likely, which lets the engine run more aggressive ignition timing." },
      { h: "Controlling the boost", p: "Left alone, a turbocharger would keep building pressure until something broke. A wastegate lets some exhaust bypass the turbine once the target pressure is reached. On the intake side, a blow-off or diverter valve releases pressure when the throttle snaps shut, protecting the compressor." },
      { h: "Lag, and the cures for it", p: "Because the turbine needs exhaust flow to spin up, there is a delay between pressing the throttle and full boost. Engineers fight this with smaller, lighter turbines, twin-scroll housings that keep exhaust pulses separate, two turbochargers sharing the work, and, in recent hybrids, electric motors that fill the gap or even spin the turbo directly." },
      { p: "In the anatomy laboratory, turbocharged cars in the collection show their turbochargers and intercoolers in the exploded view. Select one to read how the compressor and turbine work together." },
    ],
    related: (c) => /turbo/i.test(c.engine.aspiration ?? ""), anatomyFocus: "Turbocharger",
  },
  {
    slug: "why-hypercars-went-hybrid", kicker: "Powertrains", minutes: 6,
    title: "Why the fastest cars went hybrid",
    dek: "Electric motors were once a compromise. In the hypercar they became a weapon: instant torque, recovered energy and freedom from turbo lag.",
    body: [
      { p: "A combustion engine makes its best torque in a band of engine speeds, and needs a gearbox to stay there. An electric motor makes strong torque from standstill. Combining the two lets each cover the other's weakness." },
      { h: "Filling the gaps", p: "The most visible job of the electric motor in a performance hybrid is torque fill. While a turbocharger spools or the gearbox changes ratio, the motor adds drive at once, so acceleration feels continuous rather than stepped." },
      { h: "Energy that would have been heat", p: "Under braking, the motor runs as a generator and charges a battery. Energy that friction brakes would have turned into heat is stored and used again on the next straight. The battery in a performance hybrid is usually small and built for power rather than range: it must accept and deliver large currents quickly." },
      { h: "Driving the front axle", p: "Placing motors on the front axle gives a rear-engined car all-wheel drive without a mechanical driveshaft to the front. Separate motors for each front wheel go further: software can send more torque to the outside wheel in a corner, helping the car turn." },
      { h: "The cost is mass", p: "Motors, inverters, cabling and battery add weight, and weight works against everything a sports car does. That is why hybrid hypercars pair their electric systems with carbon-fibre structures and why their engineers count every kilogram." },
      { p: "Hybrid cars in the collection list their motors and battery under Engineering. Their anatomy laboratories add the motor, inverter and battery pack to the exploded view." },
    ],
    related: (c) => c.engine.hybrid, anatomyFocus: "Electric motor",
  },
  {
    slug: "the-carbon-fibre-tub", kicker: "Structures", minutes: 5,
    title: "The carbon-fibre tub: a racing idea in a road car",
    dek: "At the centre of most modern hypercars is a single moulded shell that holds the occupants, carries the loads and survives the crash.",
    body: [
      { p: "Carbon-fibre-reinforced polymer is made from very fine carbon fibres set in resin. Fibres are strong and stiff along their length, so engineers lay up sheets in chosen directions to put strength exactly where the loads run. The result can be far stiffer for its weight than steel or aluminium." },
      { h: "Why a tub", p: "A monocoque, or tub, is a closed shell in which the skin itself carries the loads, rather than a frame with panels hung on it. Formula 1 adopted carbon tubs in the early 1980s. In a road car, the tub forms the passenger cell; the engine and front structures bolt to it." },
      { h: "Stiffness you can feel", p: "Torsional stiffness, resistance to twisting, lets the suspension do its job precisely. If the body flexes, the wheel geometry changes under load and the car becomes less predictable. A stiff tub means springs and dampers can be tuned for the road, not to make up for a flexible structure." },
      { h: "Crashworthiness", p: "Carbon composites absorb crash energy by crushing progressively, fibre by fibre, rather than bending. Crash structures in front of and behind the tub are designed to be sacrificed, while the tub itself keeps its shape around the occupants." },
      { h: "The catch", p: "Carbon structures are slow and expensive to make, and difficult to repair. That is why they appear first in low-volume cars and only gradually move down the market." },
      { p: "Where a car's source documents a carbon-fibre monocoque, its anatomy laboratory shows the tub as its own component." },
    ],
    related: (c) => /carbon/i.test(`${c.engineering.map((q) => q.text).join(" ")} ${c.layout ?? ""}`) && ["hypercar", "supercar"].includes(c.category), anatomyFocus: "Carbon monocoque",
  },
  {
    slug: "downforce-and-drag", kicker: "Aerodynamics", minutes: 5,
    title: "Downforce and drag: the invisible hand on a fast car",
    dek: "At speed, the air around a car pushes harder than the engine. Shaping it decides whether the car sticks, slips or flies.",
    body: [
      { p: "Aerodynamic forces grow with the square of speed. Double the speed and the drag, and any downforce, roughly quadruple. At motorway pace that is a nuisance; at the speeds the fastest cars reach, air becomes the dominant force on the car." },
      { h: "Drag", p: "Drag is the air's resistance to the car moving through it. It is the product of the frontal area, the drag coefficient (how cleanly the shape lets air pass) and the square of speed. Because the power needed to overcome drag rises with the cube of speed, each extra step in top speed costs far more power than the one before." },
      { h: "Downforce", p: "Wings and diffusers are shaped like upside-down aircraft wings. They create lower pressure beneath the car or on the underside of the wing, pressing the tyres harder into the road. More grip means higher cornering and braking speeds, but downforce usually brings extra drag with it." },
      { h: "Active aerodynamics", p: "To get both, many hypercars move their aerodynamic surfaces. A rear wing can lie flat for low drag on a straight, rise for grip in corners, and stand almost upright as an air brake. Flaps in the underbody and front can open and close for the same reasons. Sensors and software decide the setting many times a second." },
      { h: "The underbody", p: "The floor is often the most powerful aerodynamic device on a car. A smooth underside that rises into a diffuser at the rear accelerates the air beneath the car, lowering its pressure and generating downforce with relatively little drag." },
      { p: "The anatomy laboratory's aerodynamic mode visualises airflow over each car's documented proportions. The streamlines are illustrative, not a simulation of that car's real aerodynamics." },
    ],
    related: (c) => c.category === "hypercar", anatomyFocus: "Aerodynamics",
  },
];
