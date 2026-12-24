"""The figures' own skeleton: 57 bones with axis-aligned rest frames, folded down from MakeHuman's 163."""
import numpy as np
from human import Skeleton, BODY_VERTS
from kit import top4

SIDES = ('L', 'R')
FINGERS = ('thumb', 'index', 'middle', 'ring', 'pinky')
BONES = ['hips', 'spine1', 'spine2', 'spine3', 'neck', 'head', 'eyeL', 'eyeR']; PARENT = {'hips': None, 'spine1': 'hips', 'spine2': 'spine1', 'spine3': 'spine2', 'neck': 'spine3', 'head': 'neck', 'eyeL': 'head', 'eyeR': 'head'}
for s in SIDES:
    chain = [('shoulder', 'spine3'), ('upperarm', 'shoulder'), ('forearm', 'upperarm'), ('twist', 'forearm'), ('hand', 'forearm')] + [(f'{f}{i}', f'{f}{i-1}' if i > 1 else 'hand') for f in FINGERS for i in (1, 2, 3)] + [('thigh', 'hips'), ('shin', 'thigh'), ('foot', 'shin'), ('toe', 'foot')]
    for b, p in chain: BONES.append(b + s); PARENT[b + s] = p if p in ('spine3', 'hips') else p + s
BONES += ['prop', 'prop2']; PARENT['prop'] = 'handR'; PARENT['prop2'] = 'handL'
INDEX = {b: i for i, b in enumerate(BONES)}

# MakeHuman bone → ours. Everything not named follows its parent.
FOLD = {'root': 'hips', 'spine05': 'spine1', 'spine04': 'spine1', 'spine03': 'spine2', 'spine02': 'spine3', 'spine01': 'spine3', 'neck01': 'neck', 'neck02': 'neck', 'neck03': 'head', 'head': 'head', 'jaw': 'head', 'breast.L': 'spine3', 'breast.R': 'spine3'}
for s in SIDES:
    FOLD.update({f'{a}.{s}': b + s for a, b in dict(clavicle='shoulder', shoulder01='shoulder', upperarm01='upperarm', upperarm02='upperarm', lowerarm01='forearm', lowerarm02='twist', wrist='hand', upperleg01='thigh', upperleg02='thigh', lowerleg01='shin', lowerleg02='shin', foot='foot').items()}); FOLD[f'pelvis.{s}'] = 'hips'; FOLD[f'eye.{s}'] = 'eye' + s
    for i, f in enumerate(FINGERS):
        for k in (1, 2, 3): FOLD[f'finger{i+1}-{k}.{s}'] = f'{f}{k}{s}'
    for i in range(1, 6): FOLD[f'toe{i}-1.{s}'] = 'toe' + s
HEADS = {'hips': 'root', 'spine1': 'spine04', 'spine2': 'spine03', 'spine3': 'spine02', 'neck': 'neck01', 'head': 'neck03'}


class Rig:
    def __init__(self, human):
        sk = Skeleton(human); self.sk = sk
        def fold(b):
            while b not in FOLD: b = sk.parent[b]
            return FOLD[b]
        inv = {}
        for a, b in FOLD.items(): inv.setdefault(b, a)
        inv.update(HEADS); self.rest = np.zeros((len(BONES), 3))
        for b in BONES:
            if b.startswith('eye'): self.rest[INDEX[b]] = human.joint(b[-1].lower() + '-eye')
            elif b in inv: self.rest[INDEX[b]] = sk.head[inv[b]]
        # Props are modelled round their own origin, so their bones rest there.
        # Directions used when a source animation is laid over this body.
        self.tip = {b: sk.tail[inv[b]] for b in BONES if b in inv}
        W = np.zeros((len(human.v), len(BONES)))
        for b, rows in sk.weights.items():
            t = INDEX[fold(b)]
            if BONES[t].startswith('eye'): t = INDEX['head']
            for i, w in rows: W[i, t] += w
        W[W.sum(1) < 1e-6, 0] = 1; self.j, self.w = top4(W); self.W = W
    def __getitem__(self, b): return self.rest[INDEX[b]]
